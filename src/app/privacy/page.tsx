import type { Metadata } from "next";
import Link from "next/link";
import { Legal } from "@/components/legal";
import { SITE_NAME } from "@/lib/config";
export const metadata: Metadata = { title: "Privacy" };
export default function Privacy() {
  return <Legal title="Privacy policy">
    <p style={{ marginTop: "1rem" }}>This says what {SITE_NAME} keeps about you, why, and who can see it. We do not sell personal data, and we do not use advertising trackers.</p>
    <h2>What we keep</h2>
    <ul><li><strong>Sign-in details:</strong> your email or phone number, or your name, email and account id from Google or Apple. Passwords are stored only in scrambled (hashed) form.</li>
      <li><strong>Your profile:</strong> what you enter, including photos. We remove hidden data such as location from photos.</li>
      <li><strong>Your asking range,</strong> if you are a creator. No other member is shown it.</li>
      <li><strong>Your audience insights,</strong> if you are a creator and choose to add them. Signed-in brands can see them, with the views and likes of your past work.</li>
      <li><strong>Deals:</strong> offers, messages, prices, and a record of each step.</li>
      <li><strong>Security data:</strong> the internet address and browser of your signed-in devices, and counts that stop abuse.</li></ul>
    <p>Card, UPI and bank details go straight to Razorpay. We never see or store them.</p>
    <h2>Why we use it</h2><p>To run your account, show your profile, make deals and payments work, prevent fraud, answer complaints and meet legal duties. You give your consent when you create an account, and you can withdraw it by deleting the account.</p>
    <h2>Who can see it</h2>
    <ul><li>Everyone can see a published profile, and open campaigns. Your email and phone number are never shown on them.</li>
      <li>Only the two sides of a deal can see its messages. Our administrators may look at them only to deal with a report, a security problem or a legal duty.</li>
      <li>Companies that run parts of the service receive what they need: our hosting provider, Razorpay for payments, our email and text message providers, and Google or Apple if you sign in with them. Some may process data outside India.</li>
      <li>Authorities, when the law requires it.</li></ul>
    <h2>Cookies</h2><p>We use only the cookies that keep you signed in and protect sign-in. Razorpay may set its own when you open its payment window.</p>
    <h2>How long we keep it</h2><p>Until you delete your account in <Link href="/settings">Settings</Link>. Your profile, photos, contact details and asking range are then removed. Deal records and messages stay without your name, because the other side and tax law may need them.</p>
    <h2>Your choices</h2><p>You can see and correct your details in your profile, hide it, or delete your account. For a copy of your data, to name someone to act for you, or to complain, use our <Link href="/contact">contact page</Link>. You can also complain to the Data Protection Board of India.</p>
    <h2>Children</h2><p>The site is for people aged 18 or over.</p></Legal>;
}
