import React from "react";
import { Link } from "react-router-dom";
import "../Styles/Component/Login.scss";

// Legacy login component intentionally contains no client-side credentials.
// Secure customer/admin authentication will be wired to the dedicated store backend.
export default function Login() {
  return (
    <div className="login-container">
      <section className="login-box">
        <h2>Customer sign-in</h2>
        <p>Secure account access is being configured for the store.</p>
        <Link to="/">Return to the store</Link>
      </section>
    </div>
  );
}
