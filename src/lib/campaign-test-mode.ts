import "server-only";

/** Test ortamında iyzico ödemesini atla — yalnızca CAMPAIGN_SKIP_PAYMENT=true iken. */
export function isCampaignSkipPaymentEnabled(): boolean {
  const flag = process.env.CAMPAIGN_SKIP_PAYMENT?.trim().toLowerCase();
  return flag === "true" || flag === "1";
}

/** Test modunda işletme başına tek deneme sınırını kaldır. */
export function isCampaignSkipTrialLimitEnabled(): boolean {
  if (!isCampaignSkipPaymentEnabled()) {
    return false;
  }

  const flag = process.env.CAMPAIGN_SKIP_TRIAL_LIMIT?.trim().toLowerCase();
  if (flag === "false" || flag === "0") {
    return false;
  }

  return true;
}
