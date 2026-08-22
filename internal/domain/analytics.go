package domain

import (
	"time"
)

type ClickEvent struct {
	LinkID      int64     `json:"link_id"`
	ClickedAt   time.Time `json:"clicked_at"`
	IP          string    `json:"ip"`
	UserAgent   string    `json:"user_agent"`
	Referrer    string    `json:"referrer"`
	UTMSource   string    `json:"utm_source,omitempty"`
	UTMMedium   string    `json:"utm_medium,omitempty"`
	UTMCampaign string    `json:"utm_campaign,omitempty"`
	UTMTerm     string    `json:"utm_term,omitempty"`
	UTMContent  string    `json:"utm_content,omitempty"`
}

type ClickRecord struct {
	ID          int64     `json:"id"`
	LinkID      int64     `json:"link_id"`
	ClickedAt   time.Time `json:"clicked_at"`
	Referrer    string    `json:"referrer"`
	Country     string    `json:"country"`
	City        string    `json:"city"`
	Browser     string    `json:"browser"`
	OS          string    `json:"os"`
	DeviceType  string    `json:"device_type"`
	UTMSource   string    `json:"utm_source,omitempty"`
	UTMMedium   string    `json:"utm_medium,omitempty"`
	UTMCampaign string    `json:"utm_campaign,omitempty"`
	UTMTerm     string    `json:"utm_term,omitempty"`
	UTMContent  string    `json:"utm_content,omitempty"`
	IsUnique    bool      `json:"is_unique"`
}

type AnalyticsSummary struct {
	TotalClicks    int64             `json:"total_clicks"`
	UniqueVisitors int64             `json:"unique_visitors"`
	Timeseries     []TimeseriesPoint `json:"timeseries"`
	TopReferrers   []ReferrerStat    `json:"top_referrers"`
	Countries      []CountryStat     `json:"countries"`
	Devices        []DeviceStat      `json:"devices"`
	Browsers       []BrowserStat     `json:"browsers"`
	OS             []OSStat          `json:"os"`
	Campaigns      []UTMStat         `json:"campaigns"`
	Sources        []UTMStat         `json:"sources"`
	Mediums        []UTMStat         `json:"mediums"`
}

type TimeseriesPoint struct {
	Date   string `json:"date"`
	Clicks int64  `json:"clicks"`
	Unique int64  `json:"unique"`
}

type ReferrerStat struct {
	Referrer string `json:"referrer"`
	Clicks   int64  `json:"clicks"`
}

type CountryStat struct {
	Country string `json:"country"`
	Clicks  int64  `json:"clicks"`
}

type DeviceStat struct {
	Device string `json:"device"`
	Clicks int64  `json:"clicks"`
}

type BrowserStat struct {
	Browser string `json:"browser"`
	Clicks  int64  `json:"clicks"`
}

type OSStat struct {
	OS     string `json:"os"`
	Clicks int64  `json:"clicks"`
}

type UTMStat struct {
	Name   string `json:"name"`
	Clicks int64  `json:"clicks"`
}
