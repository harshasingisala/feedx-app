import { Share } from 'react-native';

export interface OpportunityShareItem {
  id?: string | number;
  title?: string;
  company?: string;
  company_name?: string;
  type?: string;
  stipend?: string;
  location?: string;
  deadline?: string;
  apply_url?: string;
  apply_link?: string;
  company_website?: string;
}

/**
 * Builds the canonical FEEDX in-app deep link and formatted share message
 * so shared links route users into the FEEDX application rather than external pages.
 */
export function buildOpportunitySharePayload(opportunity: OpportunityShareItem) {
  const safeId = opportunity?.id ? encodeURIComponent(String(opportunity.id)) : '';
  const feedxAppUrl = safeId
    ? `feedx://opportunity-detail?id=${safeId}`
    : 'feedx://(tabs)/opportunities';
  const webPortalUrl = 'https://feedxpolytechnic.com';

  const stipendMsg = opportunity.stipend ? `\n💰 Stipend/Salary: ${opportunity.stipend}` : '';
  const locationMsg = opportunity.location ? `\n📍 Location: ${opportunity.location}` : '';
  const typeMsg = opportunity.type ? `\n💼 Type: ${opportunity.type}` : '';

  let deadlineMsg = '\n⏳ Last Date to Apply: Open / Apply Soon';
  let availabilityMsg = '\n🟢 Status: Available';

  if (opportunity.deadline) {
    const deadlineDate = new Date(opportunity.deadline);
    const isValidDate = !isNaN(deadlineDate.getTime());
    const formattedDeadline = isValidDate
      ? deadlineDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : opportunity.deadline;

    deadlineMsg = `\n⏳ Last Date to Apply: ${formattedDeadline}`;

    if (isValidDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      deadlineDate.setHours(0, 0, 0, 0);

      const diffDays = Math.ceil((deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays > 0) {
        availabilityMsg = `\n🟢 Status: Active & Available (${diffDays} day${diffDays === 1 ? '' : 's'} left)`;
      } else if (diffDays === 0) {
        availabilityMsg = '\n⚠️ Status: Available (Last Day Today!)';
      } else {
        availabilityMsg = '\n🔴 Status: Expired (Deadline Passed)';
      }
    }
  }

  const companyName = opportunity.company || opportunity.company_name || 'FEEDX';
  const message =
    `🚀 ${opportunity.title || 'Opportunity'} at ${companyName}` +
    `${typeMsg}${stipendMsg}${locationMsg}${deadlineMsg}${availabilityMsg}\n\n` +
    `👉 View & apply in the FEEDX App: ${feedxAppUrl}\n` +
    `🌐 FEEDX Portal: ${webPortalUrl}`;

  return {
    title: opportunity.title || 'FEEDX Opportunity',
    url: feedxAppUrl,
    message,
  };
}

export async function shareOpportunity(opportunity: OpportunityShareItem | null | undefined): Promise<void> {
  if (!opportunity) return;
  try {
    const payload = buildOpportunitySharePayload(opportunity);
    await Share.share(payload);
  } catch (error) {
    console.warn('Sharing failed', error);
  }
}
