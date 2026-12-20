import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export const metadata = { title: "ورود" };

export default function LoginPage() {
  return (
    <div className="wrap-sm page">
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
