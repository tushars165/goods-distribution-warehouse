import { Check, Wifi } from 'lucide-react';

/** Three hand-built device mockups: admin panel on desktop, picker on iPad and on a phone. */
export default function DeviceShowcase() {
  return (
    <div className="mk-devices" aria-hidden>
      <div className="mk-dev-labels">
        <span>Admin panel</span>
        <span>iPad</span>
        <span>Phone</span>
      </div>
      <div className="mk-dev-row">
        {/* Desktop */}
        <div className="mk-desktop">
          <div className="mk-screen">
            <div className="mk-dt-side">
              <i className="on" /><i /><i /><i /><i />
            </div>
            <div className="mk-dt-main">
              <div className="mk-dt-banner">Good morning, Dana</div>
              <div className="mk-dt-kpis">
                {[['Waiting', 11], ['In progress', 16], ['Check', 1], ['Done', 28]].map(([l, n]) => (
                  <div key={l}><small>{l}</small><b>{n}</b></div>
                ))}
              </div>
              {[92, 64, 100, 38, 70].map((w, i) => (
                <div className="mk-dt-row" key={i}>
                  <span className="mk-dt-name" />
                  <span className="mk-dt-bar"><span style={{ width: `${w}%` }} /></span>
                  <span className={`mk-dt-chip c${i % 3}`} />
                </div>
              ))}
            </div>
          </div>
          <div className="mk-stand" />
        </div>
        {/* Tablet */}
        <div className="mk-tablet">
          <div className="mk-screen mk-tab-screen">
            <div className="mk-tab-top"><span>SO-48213</span><span className="mk-ok"><Wifi className="icon" /> Online</span></div>
            <div className="mk-tab-grid">
              <div>
                <div className="mk-zone">Dairy</div>
                <div className="mk-loc">DA-01-A1</div>
                <div className="mk-prod">Full Cream Milk 2L</div>
                <div className="mk-scanok"><Check className="icon" /> Matched</div>
                <div className="mk-confirm">Confirm 6 CTN</div>
              </div>
              <div className="mk-qtybox"><small>CTN</small><b>6</b></div>
            </div>
          </div>
        </div>
        {/* Phone */}
        <div className="mk-phone">
          <div className="mk-screen mk-ph-screen">
            <div className="mk-zone fz">Freezer</div>
            <div className="mk-loc sm">FZ-02-B1</div>
            <div className="mk-prod">Chicken 5kg</div>
            <div className="mk-ubd">UBD 14 Dec × 4</div>
            <div className="mk-confirm">Confirm 4</div>
          </div>
        </div>
      </div>
    </div>
  );
}
