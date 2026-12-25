import { SUPPORT_CONTACT, SUPPORT_ISSUES_URL } from '@/lib/support-contact';

export function SupportContact() {
  if (SUPPORT_CONTACT) return <>email <a href={`mailto:${SUPPORT_CONTACT.email}`}>{SUPPORT_CONTACT.email}</a></>;
  return <>use the <a href={SUPPORT_ISSUES_URL} rel="noreferrer">Noesis support page</a>, which is public, so leave out private details</>;
}
