package service

import (
	"compress/gzip"
	"context"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/oschwald/maxminddb-golang"
)

type geoIPCountryRecord struct {
	Country struct {
		ISOCode string `maxminddb:"iso_code"`
	} `maxminddb:"country"`
}

type geoIPASNRecord struct {
	ASN uint   `maxminddb:"autonomous_system_number"`
	Org string `maxminddb:"autonomous_system_organization"`
}

type GeoIPLookup struct {
	Country string
	Asn     int
	AsOrg   string
}

var (
	geoIPMu      sync.RWMutex
	geoIPCountry *maxminddb.Reader
	geoIPASN     *maxminddb.Reader
)

func geoIPDir() string {
	if dir := strings.TrimSpace(os.Getenv("GEOIP_DIR")); dir != "" {
		return dir
	}
	return "geoip"
}

func StartGeoIPUpdater() {
	dir := geoIPDir()
	_ = os.MkdirAll(dir, 0o755)
	openExistingGeoIP(dir)
	go func() {
		refreshGeoIPDatabases()
		ticker := time.NewTicker(24 * time.Hour)
		defer ticker.Stop()
		for range ticker.C {
			refreshGeoIPDatabases()
		}
	}()
}

func refreshGeoIPDatabases() {
	dir := geoIPDir()
	if err := os.MkdirAll(dir, 0o755); err != nil {
		logger.LogError(context.Background(), common.LogText("failed to create geoip directory: %s", err.Error()))
		openExistingGeoIP(dir)
		return
	}
	now := time.Now().UTC()
	month := now.Format("2006-01")
	prev := now.AddDate(0, -1, 0).Format("2006-01")
	_ = downloadGeoIPFile(dir, "dbip-country-lite", month, prev)
	_ = downloadGeoIPFile(dir, "dbip-asn-lite", month, prev)
	openExistingGeoIP(dir)
}

func downloadGeoIPFile(dir, prefix, month, prevMonth string) error {
	target := filepath.Join(dir, prefix+".mmdb")
	stamp := filepath.Join(dir, prefix+".month")
	if data, err := os.ReadFile(stamp); err == nil && strings.TrimSpace(string(data)) == month {
		if _, err := os.Stat(target); err == nil {
			return nil
		}
	}
	if err := fetchGeoIPMonth(dir, prefix, month, target, stamp); err == nil {
		return nil
	}
	if prevMonth != "" && prevMonth != month {
		return fetchGeoIPMonth(dir, prefix, prevMonth, target, stamp)
	}
	return fmt.Errorf("geoip download failed for %s", prefix)
}

func fetchGeoIPMonth(dir, prefix, month, target, stamp string) error {
	url := fmt.Sprintf("https://download.db-ip.com/free/%s-%s.mmdb.gz", prefix, month)
	client := &http.Client{Timeout: 60 * time.Second}
	resp, err := client.Get(url)
	if err != nil {
		logger.LogError(context.Background(), common.LogText("geoip download failed for %s: %s", prefix, err.Error()))
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		err = fmt.Errorf("status %d", resp.StatusCode)
		logger.LogError(context.Background(), common.LogText("geoip download failed for %s: %s", prefix, err.Error()))
		return err
	}
	gz, err := gzip.NewReader(resp.Body)
	if err != nil {
		logger.LogError(context.Background(), common.LogText("geoip gzip failed for %s: %s", prefix, err.Error()))
		return err
	}
	defer gz.Close()
	tmp := target + ".tmp"
	out, err := os.Create(tmp)
	if err != nil {
		return err
	}
	if _, err = io.Copy(out, gz); err != nil {
		out.Close()
		_ = os.Remove(tmp)
		logger.LogError(context.Background(), common.LogText("geoip write failed for %s: %s", prefix, err.Error()))
		return err
	}
	if err = out.Close(); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	if err = os.Rename(tmp, target); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	_ = os.WriteFile(stamp, []byte(month), 0o644)
	_ = dir
	return nil
}

func openExistingGeoIP(dir string) {
	country, countryErr := openMMDB(filepath.Join(dir, "dbip-country-lite.mmdb"))
	asn, asnErr := openMMDB(filepath.Join(dir, "dbip-asn-lite.mmdb"))
	geoIPMu.Lock()
	oldCountry := geoIPCountry
	oldASN := geoIPASN
	if countryErr == nil {
		geoIPCountry = country
	}
	if asnErr == nil {
		geoIPASN = asn
	}
	geoIPMu.Unlock()
	if countryErr == nil && oldCountry != nil && oldCountry != country {
		go closeGeoIPLater(oldCountry)
	}
	if asnErr == nil && oldASN != nil && oldASN != asn {
		go closeGeoIPLater(oldASN)
	}
}

func closeGeoIPLater(reader *maxminddb.Reader) {
	time.Sleep(30 * time.Second)
	_ = reader.Close()
}

func openMMDB(path string) (*maxminddb.Reader, error) {
	if _, err := os.Stat(path); err != nil {
		return nil, err
	}
	return maxminddb.Open(path)
}

func LookupGeoIP(ipStr string) GeoIPLookup {
	ip := net.ParseIP(ipStr)
	if ip == nil {
		return GeoIPLookup{}
	}
	geoIPMu.RLock()
	defer geoIPMu.RUnlock()
	result := GeoIPLookup{}
	if geoIPCountry != nil {
		var rec geoIPCountryRecord
		if err := geoIPCountry.Lookup(ip, &rec); err == nil {
			result.Country = strings.ToUpper(strings.TrimSpace(rec.Country.ISOCode))
		}
	}
	if geoIPASN != nil {
		var rec geoIPASNRecord
		if err := geoIPASN.Lookup(ip, &rec); err == nil {
			result.Asn = int(rec.ASN)
			result.AsOrg = rec.Org
		}
	}
	return result
}
