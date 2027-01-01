import { AdminSignInForm } from "@/components/admin-sign-in-form";

export default function AdminLoginPage() {
  return (
    <AdminSignInForm
      title="Admin sign in"
      intro="Same account as the arcade app admin."
      redirectTo="/admin"
    />
  );
}
