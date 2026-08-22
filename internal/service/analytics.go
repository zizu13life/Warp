package service

import (
	"context"
	"fmt"

	"github.com/distributed-url-shortener/internal/domain"
	"github.com/distributed-url-shortener/internal/repository/postgres"
)

type AnalyticsService struct {
	analyticsRepo *postgres.AnalyticsRepository
	linkRepo      *postgres.LinkRepository
}

func NewAnalyticsService(analyticsRepo *postgres.AnalyticsRepository, linkRepo *postgres.LinkRepository) *AnalyticsService {
	return &AnalyticsService{
		analyticsRepo: analyticsRepo,
		linkRepo:      linkRepo,
	}
}

// GetLinkAnalytics returns a full analytics summary for a link ID including UTM metrics.
func (s *AnalyticsService) GetLinkAnalytics(ctx context.Context, linkID int64, periodDays int) (*domain.AnalyticsSummary, error) {
	// Verify the link exists
	if _, err := s.linkRepo.GetByID(ctx, linkID); err != nil {
		return nil, fmt.Errorf("analytics: %w", err)
	}

	if periodDays <= 0 {
		periodDays = 7
	}

	total, unique, err := s.analyticsRepo.GetSummary(ctx, linkID)
	if err != nil {
		return nil, err
	}

	timeseries, err := s.analyticsRepo.GetTimeseries(ctx, linkID, periodDays)
	if err != nil {
		return nil, err
	}

	referrers, err := s.analyticsRepo.GetTopReferrers(ctx, linkID, 10)
	if err != nil {
		return nil, err
	}

	countries, err := s.analyticsRepo.GetCountryBreakdown(ctx, linkID, 10)
	if err != nil {
		return nil, err
	}

	devices, err := s.analyticsRepo.GetDeviceBreakdown(ctx, linkID)
	if err != nil {
		return nil, err
	}

	browsers, err := s.analyticsRepo.GetBrowserBreakdown(ctx, linkID)
	if err != nil {
		return nil, err
	}

	osStats, err := s.analyticsRepo.GetOSBreakdown(ctx, linkID)
	if err != nil {
		return nil, err
	}

	campaigns, err := s.analyticsRepo.GetUTMCampaigns(ctx, linkID, 10)
	if err != nil {
		return nil, err
	}

	sources, err := s.analyticsRepo.GetUTMSources(ctx, linkID, 10)
	if err != nil {
		return nil, err
	}

	mediums, err := s.analyticsRepo.GetUTMMediums(ctx, linkID, 10)
	if err != nil {
		return nil, err
	}

	return &domain.AnalyticsSummary{
		TotalClicks:    total,
		UniqueVisitors: unique,
		Timeseries:     timeseries,
		TopReferrers:   referrers,
		Countries:      countries,
		Devices:        devices,
		Browsers:       browsers,
		OS:             osStats,
		Campaigns:      campaigns,
		Sources:        sources,
		Mediums:        mediums,
	}, nil
}
