export function Footer() {
  return (
    <footer className="footer theme-navy">
      <div className="container footer__inner">
        <p>
          <strong>SmartRoute</strong> — Bakı üçün ağıllı ictimai nəqliyyat naviqatoru.
        </p>
        <p className="muted">
          Xəritə məlumatı © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>{' '}
          iştirakçıları (ODbL). Rəsmi nəqliyyat xidməti deyil; vaxt və haqq məlumatları təxmini ola bilər.
        </p>
      </div>
    </footer>
  );
}
