import { Download, Package, ShieldCheck, Sparkles } from 'lucide-react';
import { BRICK_MAP, formatResistance } from '../engine/catalog';
import { useWorkbenchStore } from '../store/useWorkbenchStore';

export function BomView() {
  const { bricks, projectTitle, showBaseplate } = useWorkbenchStore();

  const grouped = bricks.reduce<
    Record<
      string,
      {
        sku: string;
        name: string;
        spec: string;
        qty: number;
        unitPrice: number;
      }
    >
  >((acc, b) => {
    const def = BRICK_MAP[b.kind];
    const spec =
      b.kind === 'resistor'
        ? formatResistance(b.resistance ?? 330)
        : b.kind === 'battery_9v' || b.kind === 'battery_3v'
          ? `${b.voltage ?? def.defaultVoltage}V DC`
          : b.kind === 'led'
            ? `Lamp ${b.ledColor ?? def.defaultLedColor}`
            : def.isWire
              ? 'Conductive ABS Busbar'
              : 'Printed Modular Brick';
    const key = `${def.sku}|${spec}`;
    if (!acc[key]) {
      acc[key] = { sku: def.sku, name: def.name, spec, qty: 0, unitPrice: def.unitPriceUsd };
    }
    acc[key].qty += 1;
    return acc;
  }, {});

  const rows = Object.values(grouped);
  const brickSubtotal = rows.reduce((sum, r) => sum + r.qty * r.unitPrice, 0);
  const baseplatePrice = showBaseplate ? 8.0 : 0;
  const kitTotal = brickSubtotal + baseplatePrice;

  const exportCsv = () => {
    const header = 'SKU,Brick Module,Spec,Quantity,Unit Price (USD),Line Total (USD)\n';
    const body = rows
      .map(
        (r) =>
          `${r.sku},"${r.name}","${r.spec}",${r.qty},${r.unitPrice.toFixed(2)},${(r.qty * r.unitPrice).toFixed(2)}`,
      )
      .join('\n');
    const footer = `\nVB-BASE-16X12,"VoltBrick 16x12 Stud Baseplate","ABS Insulating Grid",1,${baseplatePrice.toFixed(2)},${baseplatePrice.toFixed(2)}`;
    const blob = new Blob([header + body + footer], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectTitle.toLowerCase().replace(/\s+/g, '-')}-voltbrick-bom.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="vb-scroll h-full w-full overflow-y-auto bg-[#f4f7fb] p-6">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Physical Hardware Kit &amp; Bill of Materials
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Zero loose wires — every conductive brick and component maps 1:1 to a physical injection-molded VoltBrick kit.
            </p>
          </div>
          <button
            onClick={exportCsv}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
          >
            <Download className="h-3.5 w-3.5" />
            Export BOM CSV
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">VoltBrick Module</th>
                <th className="px-4 py-3">Specification</th>
                <th className="px-4 py-3 text-center">Qty</th>
                <th className="px-4 py-3 text-right">Unit</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.sku + r.spec} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-500">
                    {r.sku}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{r.name}</td>
                  <td className="px-4 py-3 text-slate-600">{r.spec}</td>
                  <td className="px-4 py-3 text-center font-mono font-bold text-slate-900">
                    {r.qty}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600">
                    ${r.unitPrice.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                    ${(r.qty * r.unitPrice).toFixed(2)}
                  </td>
                </tr>
              ))}
              {showBaseplate && (
                <tr className="bg-slate-50/50">
                  <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-500">
                    VB-BASE-22X14
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    VoltBrick Optional Stud Baseplate
                  </td>
                  <td className="px-4 py-3 text-slate-600">Insulating ABS Baseplate</td>
                  <td className="px-4 py-3 text-center font-mono font-bold text-slate-900">1</td>
                  <td className="px-4 py-3 text-right font-mono text-slate-600">
                    ${baseplatePrice.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                    ${baseplatePrice.toFixed(2)}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50">
                <td colSpan={5} className="px-4 py-3.5 text-right text-xs font-bold text-slate-700">
                  Estimated Physical Kit Price (Direct-to-School)
                </td>
                <td className="px-4 py-3.5 text-right font-mono text-base font-extrabold text-emerald-700">
                  ${kitTotal.toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-100">
              <Package className="h-4 w-4" />
              Hardware Roadmap (Phase 2)
            </div>
            <h2 className="mt-2 text-lg font-extrabold">Pure Snap-Stack Hardware Kits</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-blue-100">
              Because VoltBrick eliminates fragile breadboards and tangled wires, every brick uses
              internal spring-loaded brass stud contacts inside standard ABS blocks — durable for
              K-12 classrooms and zero-solder STEM labs.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-white/15 px-3 py-1">Starter Kit · $39</span>
              <span className="rounded-full bg-white/15 px-3 py-1">Classroom (20×) · $650</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <Sparkles className="h-4 w-4" />
              SaaS + Hardware Unit Economics
            </div>
            <ul className="mt-3 space-y-2.5 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-slate-900">Free Web Digital Twin:</strong> Validated
                  demand &amp; zero hardware CAC before opening injection molds.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-slate-900">School SaaS ($299/yr):</strong> Auto-graded
                  STEM missions, teacher lab templates, and instant URL sharing.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-slate-900">Hardware Upsell (~60% margin):</strong> Snap
                  conductive LEGO-compatible bricks paired with web missions via QR code.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
