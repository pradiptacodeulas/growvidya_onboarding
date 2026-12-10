'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Crown,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import saasApi from '@/lib/api';

const ENTERPRISE_FEATURES = [
  'Custom student capacity',
  'Customized cloud storage',
  'Free School Website + Admin Panel',
  'Tailored subscription plans',
  'Institution-specific solutions',
  'Scalable infrastructure',
  'Additional storage options',
  'Communication add-ons',
  'Custom requirement planning',
  'Personalized consultation',
];

const formatCycleLabel = (raw) => {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

export default function PricingCatalog() {
  const router = useRouter();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeCycle, setActiveCycle] = useState('');

  const loadPlans = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await saasApi.getPlans();
      const list = Array.isArray(res?.data) ? res.data : [];
      setPlans(list);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
        err?.message ||
        'Unable to load subscription plans from the server.'
      );
      setPlans([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  // Derive distinct billing cycles strictly from live database plans
  const availableCycles = useMemo(() => {
    const map = new Map();
    plans.forEach((plan) => {
      const cycleKey = String(plan.billing_cycle || '').trim().toLowerCase();
      if (!cycleKey || map.has(cycleKey)) return;
      const meta = plan.cycle_meta || {};
      map.set(cycleKey, {
        cycle: cycleKey,
        label: meta.label || plan.billing_cycle,
        shortLabel: meta.shortLabel || meta.short_label || plan.billing_cycle,
        rank: meta.rank ?? meta.months ?? 0,
      });
    });
    return Array.from(map.values()).sort((a, b) => a.rank - b.rank);
  }, [plans]);

  useEffect(() => {
    if (availableCycles.length === 0) return;
    const exists = availableCycles.some((c) => c.cycle === activeCycle);
    if (!exists) {
      const popularPlan = plans.find((p) => Number(p.is_popular) === 1 && p.billing_cycle);
      const preferredCycle = popularPlan
        ? String(popularPlan.billing_cycle).trim().toLowerCase()
        : '';
      if (preferredCycle && availableCycles.some((c) => c.cycle === preferredCycle)) {
        setActiveCycle(preferredCycle);
      } else {
        setActiveCycle(availableCycles[0].cycle);
      }
    }
  }, [availableCycles, activeCycle, plans]);

  const visiblePlans = useMemo(() => {
    if (!activeCycle) return plans;
    return plans
      .filter((p) => String(p.billing_cycle || '').trim().toLowerCase() === activeCycle)
      .sort(
        (a, b) =>
          (Number(a.tier_rank) || 0) - (Number(b.tier_rank) || 0) ||
          parseFloat(a.price || 0) - parseFloat(b.price || 0)
      );
  }, [plans, activeCycle]);

  const handleSelectPlan = (plan) => {
    if (!plan?.id) return;
    const cycle = String(plan.billing_cycle || '').trim().toLowerCase();
    const hasTrial =
      cycle === 'trial' ||
      parseFloat(plan.price) <= 0 ||
      parseInt(plan.free_trial_days, 10) > 0;

    const params = new URLSearchParams();
    params.set('plan_id', String(plan.id));
    if (cycle) params.set('cycle', cycle);
    params.set('trial', hasTrial ? '1' : '0');

    router.push(`/register?${params.toString()}`);
  };

  const hasEnterprisePlan = useMemo(
    () =>
      visiblePlans.some(
        (p) => String(p.plan_name || '').trim().toLowerCase() === 'enterprise'
      ),
    [visiblePlans]
  );

  const totalCardCount = visiblePlans.length + (hasEnterprisePlan ? 0 : 1);
  const contactUrl = (process.env.NEXT_PUBLIC_CONTACT_URL || 'https://growvidya.in/contact').trim();

  return (
    <>
      <Header />
      <main className="flex-grow-1 py-4 py-md-5">
        <div className="container-fluid px-3 px-md-4 mx-auto" style={{ maxWidth: '1420px' }}>
          {/* Page Heading */}
          <div className="text-center mb-4">
            <h2 className="fw-bold text-dark mb-2">Choose Your Institutional Plan</h2>
            <p className="text-muted fs-15 mx-auto mb-0" style={{ maxWidth: '620px' }}>
              Select a subscription package below to configure and register your school portal.
            </p>
          </div>

          {/* Dynamic Billing Cycle Toggle */}
          {!loading && !error && availableCycles.length > 1 && (
            <div className="d-flex justify-content-center mb-4 pb-2">
              <div className="bg-white p-1 rounded-pill d-inline-flex flex-wrap justify-content-center gap-1 border shadow-sm">
                {availableCycles.map((cyc) => {
                  const isActive = activeCycle === cyc.cycle;
                  return (
                    <button
                      key={cyc.cycle}
                      type="button"
                      onClick={() => setActiveCycle(cyc.cycle)}
                      className={`btn rounded-pill px-4 py-2 fs-14 fw-semibold ${isActive ? 'btn-billing-cycle-active text-white shadow-sm' : 'btn-white text-secondary'
                        }`}
                    >
                      {cyc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="d-flex flex-column align-items-center justify-content-center py-5 my-4">
              <Loader2 size={38} className="animate-spin text-primary mb-3" />
              <h6 className="fw-bold text-dark mb-1">Loading Pricing Plans...</h6>
              <p className="text-muted fs-13 mb-0">Fetching active packages...</p>
            </div>
          )}

          {/* Error State */}
          {!loading && error && (
            <div className="card border-0 shadow-sm rounded-4 p-4 p-md-5 text-center mx-auto" style={{ maxWidth: '540px' }}>
              <AlertCircle size={36} className="text-danger mx-auto mb-3" />
              <h5 className="fw-bold text-dark mb-2">Could Not Load Plans</h5>
              <p className="text-muted fs-14 mb-4">{error}</p>
              <div>
                <button
                  type="button"
                  onClick={loadPlans}
                  className="btn btn-primary px-4 py-2 fw-semibold d-inline-flex align-items-center gap-2"
                >
                  <RefreshCw size={15} />
                  <span>Try Again</span>
                </button>
              </div>
            </div>
          )}

          {/* Empty State */}
          {!loading && !error && visiblePlans.length === 0 && (
            <div className="card border-0 shadow-sm rounded-4 p-4 p-md-5 text-center mx-auto" style={{ maxWidth: '540px' }}>
              <h5 className="fw-bold text-dark mb-2">No Active Plans Available</h5>
              <p className="text-muted fs-14 mb-0">
                There are currently no active subscription packages available.
              </p>
            </div>
          )}

          {/* Dynamic Pricing Cards + Enterprise Card */}
          {!loading && !error && visiblePlans.length > 0 && (
            <div
              className="pricing-cards-grid"
              style={{ '--pricing-cols': Math.min(5, Math.max(1, totalCardCount)) }}
            >
              {visiblePlans.map((plan) => {
                const isPopular = Number(plan.is_popular) === 1;
                const priceNum = parseFloat(plan.price || 0);
                const origPriceNum =
                  plan.original_price !== null && plan.original_price !== undefined
                    ? parseFloat(plan.original_price)
                    : 0;
                const hasOriginalDiscount = priceNum > 0 && origPriceNum > priceNum;
                const discountPercent =
                  Number(plan.discount_percent) ||
                  (hasOriginalDiscount
                    ? Math.round(((origPriceNum - priceNum) / origPriceNum) * 100)
                    : 0);
                const trialDays = Math.max(0, parseInt(plan.free_trial_days, 10) || 0);
                const includedStorageGb = Math.max(0, parseInt(plan.included_storage_gb, 10) || 0);
                const includedSmsCredits = Math.max(0, parseInt(plan.included_sms_credits, 10) || 0);
                const hasFreeTrial =
                  trialDays > 0 ||
                  String(plan.billing_cycle || '').trim().toLowerCase() === 'trial' ||
                  priceNum <= 0;
                const maxStudents = Number(plan.max_students) || 0;
                const cycleMeta = plan.cycle_meta || {};
                const rawCycleSuffix =
                  cycleMeta.shortLabel || cycleMeta.short_label || cycleMeta.label || plan.billing_cycle || '';
                const cycleSuffix = formatCycleLabel(rawCycleSuffix);
                const descriptionText = plan.description ? String(plan.description).trim() : '';
                const planItems = Array.isArray(plan.items) ? plan.items : [];
                const formattedPrice =
                  priceNum <= 0
                    ? '0.00'
                    : priceNum.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    });

                return (
                  <div
                    key={plan.id}
                    className={`pricing-card ${isPopular ? 'pricing-card--popular' : ''}`}
                  >
                    {isPopular && (
                      <div className="pricing-popular-badge">
                        <Crown size={13} fill="currentColor" strokeWidth={2} />
                        <span>Most Popular</span>
                      </div>
                    )}

                    {/* Plan Title & Description */}
                    <h4 className="pricing-card-title">{plan.plan_name}</h4>
                    <p className="pricing-card-desc">
                      {descriptionText || '\u00A0'}
                    </p>

                    {/* Price Section */}
                    <div className="pricing-card-price-slot">
                      {hasOriginalDiscount && (
                        <div className="d-flex align-items-center justify-content-center gap-2 mb-1">
                          <span className="fs-12 text-muted text-decoration-line-through fw-semibold">
                            ₹{origPriceNum.toLocaleString('en-IN')}
                          </span>
                          {discountPercent > 0 && (
                            <span className="badge bg-success-subtle text-success border border-success-subtle rounded-pill px-2 py-0 fs-10 fw-bold">
                              {discountPercent}% OFF
                            </span>
                          )}
                        </div>
                      )}

                      <div className="d-flex align-items-baseline justify-content-center flex-wrap">
                        <span className="pricing-card-currency">₹</span>
                        <span className="pricing-card-amount">{formattedPrice}</span>
                        {priceNum > 0 && cycleSuffix && (
                          <span className="pricing-card-cycle">/ {cycleSuffix}</span>
                        )}
                      </div>
                    </div>

                    {/* Action Button */}
                    <button
                      type="button"
                      onClick={() => handleSelectPlan(plan)}
                      className="pricing-cta-btn"
                    >
                      {hasFreeTrial
                        ? trialDays > 0
                          ? `Start ${trialDays} Days Free Trial`
                          : 'Start Free Trial'
                        : `Select ${plan.plan_name}`}
                    </button>

                    <hr className="pricing-card-divider" />

                    {/* Capacities & Included Modules from DB */}
                    <ul className="pricing-feature-list">

                      {includedSmsCredits > 0 && (
                        <li className="pricing-feature-item">
                          <span className="pricing-check-icon" aria-hidden="true">
                            <Check size={11} strokeWidth={3} />
                          </span>
                          <span>{includedSmsCredits.toLocaleString('en-IN')} SMS credits included</span>
                        </li>
                      )}

                      {planItems.map((item) => (
                        <li
                          key={item.id || item.item_code}
                          className="pricing-feature-item"
                        >
                          <span className="pricing-check-icon" aria-hidden="true">
                            <Check size={11} strokeWidth={3} />
                          </span>
                          <div>
                            <span>{item.item_name}</span>
                            {item.description && String(item.description).trim() && (
                              <div className="text-muted fs-12">
                                {String(item.description).trim()}
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}

              {/* Enterprise Card */}
              {!hasEnterprisePlan && (
                <div className="pricing-card">
                  <h4 className="pricing-card-title">Enterprise</h4>
                  <p className="pricing-card-desc">More Flexibility — More Possibilities</p>

                  <div className="pricing-card-price-slot">
                    <span className="pricing-enterprise-icon" aria-hidden="true">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        <line x1="17.5" y1="3.5" x2="17.5" y2="8.5" />
                        <line x1="15" y1="6" x2="20" y2="6" />
                      </svg>
                    </span>
                  </div>

                  <a href={contactUrl} target="_blank" rel="noopener noreferrer" className="pricing-cta-btn" >
                    Contact Us
                  </a>

                  <hr className="pricing-card-divider" />

                  <ul className="pricing-feature-list">
                    {ENTERPRISE_FEATURES.map((feature) => (
                      <li key={feature} className="pricing-feature-item">
                        <span className="pricing-check-icon" aria-hidden="true">
                          <Check size={11} strokeWidth={3} />
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}
