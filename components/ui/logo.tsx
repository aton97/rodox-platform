import Link from "next/link";

export function Logo() {
  return (
    <Link className="logo" href="/" aria-label="RODOx, volver al inicio">
      <span className="logo-mark" aria-hidden="true"><i /><i /><i /></span>
      <span>RODO<span className="logo-x">x</span></span>
    </Link>
  );
}
