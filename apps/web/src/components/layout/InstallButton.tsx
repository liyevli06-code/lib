import { useState } from 'react';
import { usePwaInstall } from '../../hooks/usePwaInstall';

export function InstallButton() {
  const { canInstall, iosHint, install } = usePwaInstall();
  const [open, setOpen] = useState(false);
  if (!canInstall && !iosHint) return null;
  return (
    <div className="install">
      <button
        type="button"
        className="btn btn--primary install__btn"
        onClick={() => (canInstall ? void install() : setOpen((v) => !v))}
      >
        Tətbiqi yüklə
      </button>
      {open && (
        <p className="install__hint" role="status">
          iPhone-da: Safari-də <b>Paylaş</b> düyməsinə, sonra <b>Ana ekrana əlavə et</b> seçin.
        </p>
      )}
    </div>
  );
}
