package model

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
)

const (
	StatementStatusInProgress = "in_progress"
	StatementStatusSettled    = "settled"
	StatementStatusDisputed   = "disputed"
	StatementStatusConfirmed  = "confirmed" // reserved, unused

	DisputeStatusOpen     = "open"
	DisputeStatusResolved = "resolved"

	DisputeTypeAmount = "amount"
	DisputeTypeRefund = "refund"
	DisputeTypeCalls  = "calls"
	DisputeTypeOther  = "other"

	StatementDisputeWindowDays = 15
	StatementSchemaVersion     = 1
)

// MonthlyBillingStatement is an immutable settled snapshot for one user-month.
type MonthlyBillingStatement struct {
	ID              int64   `json:"id" gorm:"primaryKey"`
	UserID          int     `json:"user_id" gorm:"uniqueIndex:idx_statement_user_month,priority:1;not null"`
	Month           string  `json:"month" gorm:"size:7;uniqueIndex:idx_statement_user_month,priority:2;not null"`
	Timezone        string  `json:"timezone" gorm:"size:16;not null"`
	PeriodStart     int64   `json:"period_start" gorm:"bigint;not null"`
	PeriodEnd       int64   `json:"period_end" gorm:"bigint;not null"`
	Currency        string  `json:"currency" gorm:"size:3;not null"`
	QuotaPerUnit    float64 `json:"quota_per_unit" gorm:"not null"`
	OpeningQuota    int     `json:"opening_quota" gorm:"not null"`
	TopupQuota      int     `json:"topup_quota" gorm:"not null"`
	ConsumeQuota    int     `json:"consume_quota" gorm:"not null"`
	RefundQuota     int     `json:"refund_quota" gorm:"not null"`
	AdjustmentQuota int     `json:"adjustment_quota" gorm:"not null"`
	ClosingQuota    int     `json:"closing_quota" gorm:"not null"`
	Payload         string  `json:"payload" gorm:"type:text;not null"`
	Status          string  `json:"status" gorm:"size:20;index;not null"`
	DisputeDeadline int64   `json:"dispute_deadline" gorm:"bigint;not null"`
	SchemaVersion   int     `json:"schema_version" gorm:"not null"`
	ClosedAt        int64   `json:"closed_at" gorm:"bigint;not null"`
	Checksum        string  `json:"checksum" gorm:"size:64;not null"`
	StatementNo     string  `json:"statement_no" gorm:"size:32;uniqueIndex;not null"`
}

func (MonthlyBillingStatement) TableName() string { return "monthly_billing_statements" }

// BillingStatementDispute is a user objection against a settled statement.
type BillingStatementDispute struct {
	ID              int64  `json:"id" gorm:"primaryKey"`
	TicketNo        string `json:"ticket_no" gorm:"size:32;uniqueIndex;not null"`
	StatementID     int64  `json:"statement_id" gorm:"index;not null"`
	UserID          int    `json:"user_id" gorm:"index;not null"`
	Month           string `json:"month" gorm:"size:7;index;not null"`
	Capabilities    string `json:"capabilities" gorm:"type:text;not null"`
	Type            string `json:"type" gorm:"size:32;not null"`
	Description     string `json:"description" gorm:"type:text;not null"`
	Contact         string `json:"contact" gorm:"size:254;not null"`
	RequestIDs      string `json:"request_ids" gorm:"type:text;not null"`
	Status          string `json:"status" gorm:"size:20;index:idx_dispute_status_created,priority:1;not null"`
	ResolutionNote  string `json:"resolution_note" gorm:"type:text"`
	AssignedAdminID int    `json:"assigned_admin_id"`
	AdjustmentQuota int    `json:"adjustment_quota"`
	AdjustmentUSD   string `json:"adjustment_usd" gorm:"size:32"`
	CreatedAt       int64  `json:"created_at" gorm:"bigint;index:idx_dispute_status_created,priority:2;not null"`
	UpdatedAt       int64  `json:"updated_at" gorm:"bigint;not null"`
	ResolvedAt      int64  `json:"resolved_at" gorm:"bigint"`
}

func (BillingStatementDispute) TableName() string { return "billing_statement_disputes" }

// BillingStatementAttachment stores dispute screenshots in the primary database
// so they survive container rebuilds without a dedicated volume.
type BillingStatementAttachment struct {
	ID          int64  `json:"id" gorm:"primaryKey"`
	DisputeID   int64  `json:"dispute_id" gorm:"index;not null"`
	UserID      int    `json:"user_id" gorm:"index;not null"`
	Filename    string `json:"filename" gorm:"size:255;not null"`
	ContentType string `json:"content_type" gorm:"size:64;not null"`
	Size        int    `json:"size" gorm:"not null"`
	Data        []byte `json:"-" gorm:"not null"`
	CreatedAt   int64  `json:"created_at" gorm:"bigint;not null"`
}

func (BillingStatementAttachment) TableName() string { return "billing_statement_attachments" }

// StatementTicketSeq allocates ST-YYYYMM-NNNN ticket numbers.
type StatementTicketSeq struct {
	Month  string `json:"month" gorm:"size:6;primaryKey"`
	NextNo int    `json:"next_no" gorm:"not null"`
}

func (StatementTicketSeq) TableName() string { return "statement_ticket_seqs" }

func ParseStatementMonth(month string) (time.Time, time.Time, error) {
	month = strings.TrimSpace(month)
	start, err := time.ParseInLocation("2006-01", month, time.UTC)
	if err != nil {
		return time.Time{}, time.Time{}, errors.New("invalid month")
	}
	return start, start.AddDate(0, 1, 0), nil
}

func CurrentStatementMonth(now time.Time) string {
	return now.UTC().Format("2006-01")
}

func PreviousStatementMonth(now time.Time) string {
	utc := now.UTC()
	first := time.Date(utc.Year(), utc.Month(), 1, 0, 0, 0, 0, time.UTC)
	return first.AddDate(0, -1, 0).Format("2006-01")
}

// StatementDisputeDeadline is 15 days after the snapshot settlement time.
func StatementDisputeDeadline(settledAt time.Time) int64 {
	return settledAt.UTC().AddDate(0, 0, StatementDisputeWindowDays).Unix()
}

func (s *MonthlyBillingStatement) EffectiveDisputeDeadline() int64 {
	if s == nil {
		return 0
	}
	if s.ClosedAt > 0 {
		return StatementDisputeDeadline(time.Unix(s.ClosedAt, 0).UTC())
	}
	return s.DisputeDeadline
}

func BackfillStatementDisputeDeadlines() error {
	if DB == nil {
		return nil
	}
	var rows []MonthlyBillingStatement
	if err := DB.Select("id", "closed_at", "dispute_deadline").Find(&rows).Error; err != nil {
		return err
	}
	for i := range rows {
		want := rows[i].EffectiveDisputeDeadline()
		if want == 0 || want == rows[i].DisputeDeadline {
			continue
		}
		if err := DB.Model(&MonthlyBillingStatement{}).Where("id = ?", rows[i].ID).Update("dispute_deadline", want).Error; err != nil {
			return err
		}
	}
	return nil
}

func UpdateStatementSnapshot(row *MonthlyBillingStatement) error {
	return DB.Model(&MonthlyBillingStatement{}).Where("id = ? AND user_id = ?", row.ID, row.UserID).Updates(map[string]any{
		"timezone":         row.Timezone,
		"period_start":     row.PeriodStart,
		"period_end":       row.PeriodEnd,
		"currency":         row.Currency,
		"quota_per_unit":   row.QuotaPerUnit,
		"opening_quota":    row.OpeningQuota,
		"topup_quota":      row.TopupQuota,
		"consume_quota":    row.ConsumeQuota,
		"refund_quota":     row.RefundQuota,
		"adjustment_quota": row.AdjustmentQuota,
		"closing_quota":    row.ClosingQuota,
		"payload":          row.Payload,
		"dispute_deadline": row.DisputeDeadline,
		"schema_version":   row.SchemaVersion,
		"checksum":         row.Checksum,
	}).Error
}

func FormatStatementNo(month string, userID int) string {
	compact := strings.ReplaceAll(month, "-", "")
	return fmt.Sprintf("ST-%s-%05d", compact, userID)
}

func GetStatementByUserMonth(userID int, month string) (*MonthlyBillingStatement, error) {
	var row MonthlyBillingStatement
	err := DB.Where("user_id = ? AND month = ?", userID, month).First(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &row, nil
}

func ListUserStatementMonths(userID int) ([]MonthlyBillingStatement, error) {
	var rows []MonthlyBillingStatement
	err := DB.Select("id", "user_id", "month", "status", "closed_at", "dispute_deadline", "statement_no").
		Where("user_id = ?", userID).Order("month DESC").Find(&rows).Error
	return rows, err
}

func InsertStatementIgnoreConflict(row *MonthlyBillingStatement) (bool, error) {
	err := DB.Create(row).Error
	if err == nil {
		return true, nil
	}
	if isDuplicateKeyError(err) {
		return false, nil
	}
	return false, err
}

func NextDisputeTicket(tx *gorm.DB, now time.Time) (string, error) {
	month := now.UTC().Format("200601")
	var seq StatementTicketSeq
	err := lockForUpdate(tx).Where("month = ?", month).First(&seq).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		seq = StatementTicketSeq{Month: month, NextNo: 1}
		if createErr := tx.Create(&seq).Error; createErr != nil {
			if !isDuplicateKeyError(createErr) {
				return "", createErr
			}
			if err = lockForUpdate(tx).Where("month = ?", month).First(&seq).Error; err != nil {
				return "", err
			}
		} else {
			ticket := fmt.Sprintf("ST-%s-%04d", month, 1)
			if err := tx.Model(&StatementTicketSeq{}).Where("month = ?", month).Update("next_no", 2).Error; err != nil {
				return "", err
			}
			return ticket, nil
		}
	} else if err != nil {
		return "", err
	}
	n := seq.NextNo
	if n < 1 {
		n = 1
	}
	if err := tx.Model(&StatementTicketSeq{}).Where("month = ?", month).Update("next_no", n+1).Error; err != nil {
		return "", err
	}
	return fmt.Sprintf("ST-%s-%04d", month, n), nil
}

func CountOpenDisputes(statementID int64) (int64, error) {
	var count int64
	err := DB.Model(&BillingStatementDispute{}).
		Where("statement_id = ? AND status = ?", statementID, DisputeStatusOpen).
		Count(&count).Error
	return count, err
}

func ListDisputesForStatement(statementID int64) ([]BillingStatementDispute, error) {
	var rows []BillingStatementDispute
	err := DB.Where("statement_id = ?", statementID).Order("id DESC").Find(&rows).Error
	return rows, err
}

func GetOpenDisputeForStatement(statementID int64) (*BillingStatementDispute, error) {
	var row BillingStatementDispute
	err := DB.Where("statement_id = ? AND status = ?", statementID, DisputeStatusOpen).
		Order("id DESC").First(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &row, nil
}

func GetDisputeByID(id int64) (*BillingStatementDispute, error) {
	var row BillingStatementDispute
	err := DB.First(&row, id).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &row, err
}

func ListDisputeAttachments(disputeID int64) ([]BillingStatementAttachment, error) {
	var rows []BillingStatementAttachment
	err := DB.Select("id", "dispute_id", "user_id", "filename", "content_type", "size", "created_at").
		Where("dispute_id = ?", disputeID).Order("id ASC").Find(&rows).Error
	return rows, err
}

func GetDisputeAttachment(id int64) (*BillingStatementAttachment, error) {
	var row BillingStatementAttachment
	err := DB.First(&row, id).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	return &row, err
}

type DisputeListFilter struct {
	Status   string
	Month    string
	UserID   int
	Username string
	TicketNo string
}

func ListDisputes(filter DisputeListFilter, startIdx, pageSize int) ([]BillingStatementDispute, int64, error) {
	tx := DB.Model(&BillingStatementDispute{})
	if filter.Status != "" {
		tx = tx.Where("status = ?", filter.Status)
	}
	if filter.Month != "" {
		tx = tx.Where("month = ?", filter.Month)
	}
	if filter.UserID > 0 {
		tx = tx.Where("user_id = ?", filter.UserID)
	}
	if ticket := strings.TrimSpace(filter.TicketNo); ticket != "" {
		tx = tx.Where("ticket_no = ?", ticket)
	}
	if username := strings.TrimSpace(filter.Username); username != "" {
		var ids []int
		if err := DB.Model(&User{}).Where("username = ?", username).Pluck("id", &ids).Error; err != nil {
			return nil, 0, err
		}
		if len(ids) == 0 {
			return []BillingStatementDispute{}, 0, nil
		}
		tx = tx.Where("user_id IN ?", ids)
	}
	var total int64
	if err := tx.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var rows []BillingStatementDispute
	err := tx.Order("id DESC").Offset(startIdx).Limit(pageSize).Find(&rows).Error
	return rows, total, err
}

func UpdateStatementStatus(id int64, status string) error {
	return DB.Model(&MonthlyBillingStatement{}).Where("id = ?", id).Update("status", status).Error
}

func ListEnabledUserIDs() ([]int, error) {
	var ids []int
	err := DB.Model(&User{}).Where("status = ?", common.UserStatusEnabled).Pluck("id", &ids).Error
	return ids, err
}
