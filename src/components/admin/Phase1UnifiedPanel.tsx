import { useEffect, useId, useMemo, useState } from 'react'
import { PRODUCTS, formatRupiah } from '../../data/products'
import { slugify } from '../../lib/slug'
import { calculatePrice } from '../../lib/pricing/pricing'
import {
  getPhase1Adapter,
  type Phase1Package,
  type Phase1ProductRef,
} from '../../lib/phase1/adapter'
import type { VariantRow } from '../../lib/phase1/supabase'
import type { FormFieldDef } from '../../lib/forms/formTemplates'
import { useAdminAuth } from './adminSession'
import './Admin.css'

interface VersionLike { ref: string; version: number; status: string }

export function Phase1UnifiedPanel() {
  const { mode } = useAdminAuth()
  const adapter = useMemo(() => getPhase1Adapter(mode), [mode])
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [notice, setNotice] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const reload = () => setTick((v) => v + 1)
  const run = async (label: string, action: () => Promise<void>) => {
    setNotice(null)
    try {
      await action()
      setNotice(`${label} berhasil (${mode === 'api' ? 'API' : 'demo'}).`)
      reload()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : `${label} gagal.`)
    }
  }

  const [products, setProducts] = useState<Phase1ProductRef[]>([])
  const [productTemplates, setProductTemplates] = useState<Array<{ ref: string; name: string }>>([])
  const [ptVersions, setPtVersions] = useState<Record<string, VersionLike[]>>({})
  const [ptName, setPtName] = useState('')
  const [formTemplates, setFormTemplates] = useState<Array<{ ref: string; name: string; key: string }>>([])
  const [ftVersions, setFtVersions] = useState<Record<string, VersionLike[]>>({})
  const [ftName, setFtName] = useState('')
  const [editingTemplateRef, setEditingTemplateRef] = useState<string | null>(null)
  const [editableFields, setEditableFields] = useState<FormFieldDef[] | null>(null)
  const [selectedProductId, setSelectedProductId] = useState('')
  const [variants, setVariants] = useState<VariantRow[]>([])
  const [variantName, setVariantName] = useState('')
  const [optionLabels, setOptionLabels] = useState<Record<string, string>>({})
  const [optionDeltas, setOptionDeltas] = useState<Record<string, string>>({})
  const [packages, setPackages] = useState<Phase1Package[]>([])
  const [pkgName, setPkgName] = useState('')
  const [pkgQueue, setPkgQueue] = useState<Record<string, { items: Phase1Package['components']; addons: Phase1Package['addons'] }>>({})
  const [pkgItemProductId, setPkgItemProductId] = useState('')
  const [pkgItemQty, setPkgItemQty] = useState('1')
  const [addonProductId, setAddonProductId] = useState('')
  const [addonAmount, setAddonAmount] = useState('0')
  const [activePkgId, setActivePkgId] = useState('')
  const [pricingRules, setPricingRules] = useState<Array<{ ref: string; productRef: string | null; version: number; isActive: boolean; baseAmount: number | null }>>([])
  const [priceHistory, setPriceHistory] = useState<Array<{ productRef: string | null; reason: string; createdAt: string; newVersion: number }>>([])
  const [ruleProductId, setRuleProductId] = useState('')
  const [ruleBaseAmount, setRuleBaseAmount] = useState('')
  const [ruleReason, setRuleReason] = useState('')

  const [baseAmount, setBaseAmount] = useState('150000')
  const [quantity, setQuantity] = useState('1')
  const [variantDelta, setVariantDelta] = useState('0')
  const calculation = useMemo(() => {
    try {
      return calculatePrice({ baseAmount: Number(baseAmount), quantity: Number(quantity), variantDeltaAmount: Number(variantDelta) })
    } catch {
      return null
    }
  }, [baseAmount, quantity, variantDelta])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      adapter.listProducts(), adapter.listProductTemplates(), adapter.listFormTemplates(),
      adapter.listPackages(), adapter.listPricingRules(), adapter.listPriceHistory(),
    ]).then(([p, pt, ft, pk, pr, ph]) => {
      if (cancelled) return
      setProducts(p); setProductTemplates(pt); setFormTemplates(ft)
      setPackages(pk); setPricingRules(pr); setPriceHistory(ph)
    }).catch(() => { if (!cancelled) setNotice('Data Phase 1 belum dapat dimuat. Pastikan backend/migration sudah diterapkan.') })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, mode])

  useEffect(() => {
    if (!selectedProductId) return
    adapter.listVariants(selectedProductId).then(setVariants).catch(() => setNotice('Variasi belum dapat dimuat.'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProductId, tick, mode])

  const productName = (ref: string | null) =>
    products.find((p) => p.id === ref)?.name ?? PRODUCTS.find((p) => p.id === ref)?.name ?? ref ?? '—'
  const shownVariants = selectedProductId ? variants : []
  const queueFor = (pkgId: string) => pkgQueue[pkgId] ?? { items: [], addons: [] }

  return (
    <div>
      <h1 className="admin-title">Template, Variasi, Paket &amp; Harga</h1>
      <p className="admin-subtitle">
        Phase 1 ({mode === 'api' ? 'jalur API nyata' : 'mode demo'}; adapter yang sama).
        D-08 Admin-only. Pajak/diskon tidak diaktifkan tanpa keputusan pemilik.
      </p>
      {notice && <p role="status" className="admin-card-text">{notice}</p>}

      <section className="admin-card" aria-label="Template produk">
        <h2 className="admin-card-title">Template produk</h2>
        <div className="admin-filters">
          <label>Nama template<input value={ptName} onChange={(e) => setPtName(e.target.value)} placeholder="Mis. Ebook standar" /></label>
          <button type="button" className="btn-primary" disabled={!ptName.trim()}
            onClick={() => void run('Template produk dibuat', async () => { await adapter.createProductTemplate(ptName.trim()); setPtName('') })}>
            Buat template
          </button>
        </div>
        {productTemplates.map((tpl) => (
          <div key={tpl.ref}>
            <p className="admin-card-text">{tpl.name}</p>
            <button type="button" className="admin-toggle-btn"
              onClick={() => void adapter.listProductTemplateVersions(tpl.ref).then((rows) => setPtVersions((s) => ({ ...s, [tpl.ref]: rows })))}>Lihat versi</button>
            <button type="button" className="admin-toggle-btn"
              onClick={() => void run('Draft template produk dibuat', () => adapter.createProductTemplateDraft(tpl.ref))}>Buat draft</button>
            {(ptVersions[tpl.ref] ?? []).map((v) => (
              <span key={v.ref} className="admin-card-text">
                v{v.version} ({v.status}){' '}
                {v.status === 'draft' && (
                  <button type="button" className="admin-toggle-btn"
                    onClick={() => void run('Versi template produk diterbitkan', () => adapter.publishProductTemplateVersion(v.ref))}>Terbitkan</button>
                )}
              </span>
            ))}
          </div>
        ))}
      </section>

      <section className="admin-card" aria-label="Template form">
        <h2 className="admin-card-title">Template form &amp; editor field</h2>
        <div className="admin-filters">
          <label>Nama template<input value={ftName} onChange={(e) => setFtName(e.target.value)} placeholder="Mis. Intake Undangan" /></label>
          <button type="button" className="btn-primary" disabled={!ftName.trim()}
            onClick={() => void run('Template form dibuat', async () => { await adapter.createFormTemplate(ftName.trim(), slugify(ftName.trim())); setFtName('') })}>
            Buat template
          </button>
        </div>
        {formTemplates.map((tpl) => (
          <div key={tpl.ref}>
            <p className="admin-card-text">{tpl.name} ({tpl.key})</p>
            <button type="button" className="admin-toggle-btn"
              onClick={() => void adapter.listFormVersions(tpl.ref).then((rows) => setFtVersions((s) => ({ ...s, [tpl.ref]: rows })))}>Lihat versi</button>
            <button type="button" className="admin-toggle-btn" aria-pressed={editingTemplateRef === tpl.ref}
              onClick={() => {
                setEditingTemplateRef(tpl.ref)
                setEditableFields(null)
                void adapter.getEditableFields(tpl.ref).then(setEditableFields).catch(() => setNotice('Field belum dapat dimuat.'))
              }}>Ubah field</button>
            {(ftVersions[tpl.ref] ?? []).map((v) => (
              <span key={v.ref} className="admin-card-text">
                v{v.version} ({v.status}){' '}
                {v.status === 'draft' && (
                  <button type="button" className="admin-toggle-btn"
                    onClick={() => void run('Versi form diterbitkan', () => adapter.publishFormVersion(tpl.ref, v.ref))}>Terbitkan snapshot</button>
                )}
              </span>
            ))}
          </div>
        ))}
        {editingTemplateRef && (
          <div aria-live="polite">
            <h3 className="admin-card-title">Editor field — {editingTemplateRef}</h3>
            {!editableFields ? (
              <p role="status" className="admin-card-text">Memuat field…</p>
            ) : editableFields.length === 0 ? (
              <p className="admin-card-text">Tidak ada field. Buat draft dari versi terbit lebih dulu (mode Supabase) atau template demo ini memang kosong.</p>
            ) : (
              <>
                {editableFields.map((field, index) => (
                  <div key={field.key} className="admin-filters">
                    <label htmlFor={`fd-${uid}-${field.key}`}>Label {field.key} ({field.type})
                      <input id={`fd-${uid}-${field.key}`} value={field.label}
                        onChange={(e) => setEditableFields((prev) => (prev ?? []).map((f, i) => (i === index ? { ...f, label: e.target.value } : f)))} />
                    </label>
                    <label htmlFor={`fr-${uid}-${field.key}`}>Wajib diisi
                      <input id={`fr-${uid}-${field.key}`} type="checkbox" checked={field.required}
                        onChange={(e) => setEditableFields((prev) => (prev ?? []).map((f, i) => (i === index ? { ...f, required: e.target.checked } : f)))} />
                    </label>
                  </div>
                ))}
                <button type="button" className="btn-primary"
                  onClick={() => void run('Draft form disimpan', async () => {
                    await adapter.createFormDraft(editingTemplateRef, editableFields ?? [])
                    setEditableFields(null)
                  })}>
                  Simpan sebagai draft baru
                </button>
                <button type="button" className="admin-toggle-btn"
                  onClick={() => void run('Versi form diterbitkan', () => adapter.publishFormVersion(editingTemplateRef, ''))}>
                  Terbitkan
                </button>
              </>
            )}
          </div>
        )}
      </section>

      <section className="admin-card" aria-label="Variasi produk">
        <h2 className="admin-card-title">Variasi produk</h2>
        <div className="admin-filters">
          <label>Produk
            <select value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)}>
              <option value="">— Pilih produk —</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>Nama variasi<input value={variantName} onChange={(e) => setVariantName(e.target.value)} placeholder="Mis. Ukuran" /></label>
          <button type="button" className="btn-primary" disabled={!selectedProductId || !variantName.trim()}
            onClick={() => void run('Variasi dibuat', async () => { await adapter.createVariant(selectedProductId, { name: variantName.trim() }); setVariantName('') })}>
            Buat variasi
          </button>
        </div>
        {shownVariants.map((variant) => (
          <div key={variant.id}>
            <p className="admin-card-text">{variant.name}</p>
            {variant.options.map((option) => (
              <p key={option.id} className="admin-card-text">
                {option.label} · +{formatRupiah(option.price_delta_amount ?? 0)} · {option.is_active ? 'aktif' : 'nonaktif'}{' '}
                <button type="button" className="admin-toggle-btn"
                  onClick={() => void run('Status opsi diubah', () => adapter.setVariantOptionActive(variant.id, option.id, !option.is_active))}>
                  {option.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                </button>{' '}
                <button type="button" className="admin-toggle-btn"
                  onClick={() => void run('Opsi dihapus', () => adapter.deleteVariantOption(variant.id, option.id))}>Hapus opsi</button>
              </p>
            ))}
            <div className="admin-filters">
              <label>Opsi baru<input value={optionLabels[variant.id] ?? ''} onChange={(e) => setOptionLabels((s) => ({ ...s, [variant.id]: e.target.value }))} placeholder="Mis. A6" /></label>
              <label>Selisih harga<input inputMode="numeric" value={optionDeltas[variant.id] ?? ''} onChange={(e) => setOptionDeltas((s) => ({ ...s, [variant.id]: e.target.value }))} placeholder="0" /></label>
              <button type="button" className="admin-toggle-btn"
                onClick={() => void run('Opsi variasi dibuat', () => adapter.createVariantOption(variant.id, { label: (optionLabels[variant.id] ?? '').trim(), priceDeltaAmount: Number(optionDeltas[variant.id] ?? 0) }))}>
                Tambah opsi
              </button>
              <button type="button" className="admin-toggle-btn"
                onClick={() => void run('Variasi dihapus', () => adapter.deleteVariant(variant.id))}>Hapus variasi</button>
            </div>
          </div>
        ))}
      </section>

      <section className="admin-card" aria-label="Paket multi-produk">
        <h2 className="admin-card-title">Paket multi-produk</h2>
        <div className="admin-filters">
          <label>Nama paket<input value={pkgName} onChange={(e) => setPkgName(e.target.value)} placeholder="Mis. Paket UMKM" /></label>
          <button type="button" className="btn-primary" disabled={!pkgName.trim()}
            onClick={() => void run('Paket dibuat', async () => { await adapter.createPackage(pkgName.trim(), slugify(pkgName.trim())); setPkgName('') })}>
            Buat paket
          </button>
        </div>
        {packages.map((pkg) => (
          <div key={pkg.id}>
            <p className="admin-card-text">
              {pkg.name} — {pkg.status} · komponen {pkg.components.length} · add-on {pkg.addons.length} ·
              harga {pkg.priceAmount !== null ? formatRupiah(pkg.priceAmount) : 'belum diterbitkan'}
            </p>
            <div className="admin-filters">
              <label>Paket aktif
                <select value={activePkgId} onChange={(e) => setActivePkgId(e.target.value)}>
                  <option value="">— Pilih paket —</option>
                  {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label>Komponen
                <select value={pkgItemProductId} onChange={(e) => setPkgItemProductId(e.target.value)}>
                  <option value="">— Pilih produk —</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label>Qty<input inputMode="numeric" value={pkgItemQty} onChange={(e) => setPkgItemQty(e.target.value)} /></label>
              <button type="button" className="admin-toggle-btn" disabled={!pkgItemProductId || !activePkgId}
                onClick={() => setPkgQueue((q) => ({
                  ...q, [activePkgId]: {
                    items: [...queueFor(activePkgId).items, { productId: pkgItemProductId, qty: Number(pkgItemQty) || 1, required: true }],
                    addons: queueFor(activePkgId).addons,
                  },
                }))}>
                Antrekan komponen
              </button>
              <label>Add-on produk
                <select value={addonProductId} onChange={(e) => setAddonProductId(e.target.value)}>
                  <option value="">— Pilih produk —</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label>Nominal add-on<input inputMode="numeric" value={addonAmount} onChange={(e) => setAddonAmount(e.target.value)} /></label>
              <button type="button" className="admin-toggle-btn" disabled={!addonProductId || !activePkgId}
                onClick={() => setPkgQueue((q) => ({
                  ...q, [activePkgId]: {
                    items: queueFor(activePkgId).items,
                    addons: [...queueFor(activePkgId).addons, { productId: addonProductId, amount: Number(addonAmount) || 0, required: false }],
                  },
                }))}>
                Antrekan add-on
              </button>
            </div>
            <p className="admin-card-text">Antrean untuk paket terpilih: {queueFor(activePkgId || pkg.id).items.length} komponen, {queueFor(activePkgId || pkg.id).addons.length} add-on.</p>
            <button type="button" className="admin-toggle-btn"
              onClick={() => void run('Komponen paket disimpan', async () => {
                await adapter.replacePackageComponents(pkg.id, queueFor(pkg.id).items, queueFor(pkg.id).addons)
                setPkgQueue((q) => ({ ...q, [pkg.id]: { items: [], addons: [] } }))
              })}>
              Simpan antrean ke paket ini
            </button>{' '}
            <button type="button" className="admin-toggle-btn"
              onClick={() => void run('Paket diterbitkan', () => adapter.publishPackage(pkg.id))}>
              Terbitkan snapshot
            </button>
          </div>
        ))}
      </section>

      <section className="admin-card" aria-label="Harga dan riwayat">
        <h2 className="admin-card-title">Aturan harga &amp; riwayat</h2>
        <div className="admin-filters">
          <label>Produk
            <select value={ruleProductId} onChange={(e) => setRuleProductId(e.target.value)}>
              <option value="">— Pilih produk —</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>Harga dasar baru<input inputMode="numeric" value={ruleBaseAmount} onChange={(e) => setRuleBaseAmount(e.target.value)} /></label>
          <label>Alasan<input value={ruleReason} onChange={(e) => setRuleReason(e.target.value)} /></label>
          <button type="button" className="btn-primary" disabled={!ruleProductId || !ruleBaseAmount}
            onClick={() => void run('Aturan harga disimpan', () => adapter.createPricingRule(ruleProductId, Number(ruleBaseAmount), ruleReason))}>
            Simpan aturan baru
          </button>
        </div>
        <h3 className="admin-card-title">Aturan aktif</h3>
        {pricingRules.filter((r) => r.isActive).length === 0 ? (
          <p className="admin-card-text">Belum ada aturan aktif.</p>
        ) : (
          pricingRules.filter((r) => r.isActive).map((rule) => (
            <p key={rule.ref} className="admin-card-text">
              {productName(rule.productRef)} — v{rule.version} · dasar {formatRupiah(rule.baseAmount ?? 0)}
            </p>
          ))
        )}
        <h3 className="admin-card-title">Riwayat perubahan harga</h3>
        {priceHistory.length === 0 ? (
          <p className="admin-card-text">Belum ada riwayat.</p>
        ) : (
          priceHistory.map((entry, index) => (
            <p key={`${entry.createdAt}-${index}`} className="admin-card-text">
              {productName(entry.productRef)} — {entry.reason} · {entry.createdAt}
            </p>
          ))
        )}
      </section>

      <section className="admin-card" aria-labelledby={`calc-${uid}-title`}>
        <h2 id={`calc-${uid}-title`} className="admin-card-title">Pratinjau kalkulator (bukan total final)</h2>
        <p className="admin-card-text">
          Angka di bawah hanya pratinjau lokal. Total otoritatif selalu dihitung server:
          mode Supabase lewat Edge Function `calculate-price` (belum dideploy), mode demo lewat
          fungsi bersama yang sama. Diskon/pajak tidak aktif tanpa keputusan pemilik.
        </p>
        <div className="admin-filters">
          <label htmlFor={`calc-${uid}-base`}>Harga dasar (Rp)
            <input id={`calc-${uid}-base`} inputMode="numeric" value={baseAmount} onChange={(e) => setBaseAmount(e.target.value)} /></label>
          <label htmlFor={`calc-${uid}-qty`}>Jumlah
            <input id={`calc-${uid}-qty`} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></label>
          <label htmlFor={`calc-${uid}-variant`}>Selisih variasi (Rp)
            <input id={`calc-${uid}-variant`} inputMode="numeric" value={variantDelta} onChange={(e) => setVariantDelta(e.target.value)} /></label>
        </div>
        {calculation ? (
          <p role="status" className="admin-card-text">Subtotal {formatRupiah(calculation.subtotal)} · Total {formatRupiah(calculation.total)}</p>
        ) : (
          <p role="alert" className="admin-error">Isian harga belum valid. Gunakan bilangan bulat rupiah dan jumlah minimal 1.</p>
        )}
      </section>
    </div>
  )
}
