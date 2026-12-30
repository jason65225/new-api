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
	_ = downloadGeoIPFile(dir, "dbip-country-lite", month)
	_ = downloadGeoIPFile(dir, "dbip-asn-lite", month)
	openExistingGeoIP(dir)
}

func downloadGeoIPFile(dir, prefix, month string) error {
	target := filepath.Join(dir, prefix+".mmdb")
	stamp := filepath.Join(dir, prefix+".month")
	if data, err := os.ReadFile(stamp); err == nil && strings.TrimSpace(string(data)) == month {
		if _, err := os.Stat(target); err == nil {
			return nil
		}
	}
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
	return nil
}

func openExistingGeoIP(dir string) {
	country, countryErr := openMMDB(filepath.Join(dir, "dbip-country-lite.mmdb"))
	asn, asnErr := openMMDB(filepath.Join(dir, "dbip-asn-lite.mmdb"))
	geoIPMu.Lock()
	defer geoIPMu.Unlock()
	if countryErr == nil {
		if geoIPCountry != nil {
			_ = geoIPCountry.Close()
		}
		geoIPCountry = country
	}
	if asnErr == nil {
		if geoIPASN != nil {
			_ = geoIPASN.Close()
		}
		geoIPASN = asn
	}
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
	countryDB := geoIPCountry
	asnDB := geoIPASN
	geoIPMu.RUnlock()
	result := GeoIPLookup{}
	if countryDB != nil {
		var rec geoIPCountryRecord
		if err := countryDB.Lookup(ip, &rec); err == nil {
			result.Country = strings.ToUpper(strings.TrimSpace(rec.Country.ISOCode))
		}
	}
	if asnDB != nil {
		var rec geoIPASNRecord
		if err := asnDB.Lookup(ip, &rec); err == nil {
			result.Asn = int(rec.ASN)
			result.AsOrg = rec.Org
		}
	}
	return result
}
