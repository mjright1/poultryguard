import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Dropdown,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Textarea,
  Title3,
} from '@fluentui/react-components';
import {
  AddRegular,
  BuildingRegular,
  CameraRegular,
  CheckmarkRegular,
  LocationRegular,
  PeopleRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  VehicleTruckRegular,
  WalletRegular,
} from '@fluentui/react-icons';
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import type {
  MarketplaceCategory,
  MarketplaceListing,
  MarketplaceOrder,
  MarketplaceOrderStatus,
} from '../api/types';
import { SEED_AGRI_CREDIT } from '../finance/agriCredit';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import {
  MARKETPLACE_CATEGORY_LABELS,
  SEED_LOGISTICS_PARTNERS,
  SEED_MARKETPLACE_STATE,
} from '../market/marketSeed';
import { useOptionalAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { resizeProfilePhoto } from '../utils/imageUpload';
import { currentTimeLabel, makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { FormError, SectionHeading, ValueChainStrip } from '../components/PagePrimitives';

type MarketFilterView =
  | 'all'
  | MarketplaceCategory
  | 'buyer_demand'
  | 'orders_logistics';

function resolveMediaSrc(pathOrDataUrl: string): string {
  if (pathOrDataUrl.startsWith('data:') || pathOrDataUrl.startsWith('http') || pathOrDataUrl.startsWith('blob:')) {
    return pathOrDataUrl;
  }
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/${pathOrDataUrl.replace(/^\//, '')}`;
}

export function MarketPage() {
  const { state, dispatch } = useFarm();
  const auth = useOptionalAuth();
  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  const farmCtx = resolveActiveFarmContext(state);

  const actor = auth?.actor ?? null;
  const roleId = actor?.activeRoleId ?? 'farmer';

  // Separate buyer, seller, supplier, and logistics permissions cleanly
  const canCreateListing = auth
    ? (auth.can('create', 'marketplace').allowed &&
       roleId !== 'poultry_buyer' &&
       roleId !== 'logistics_provider')
    : true;
  const canUpdateOrders = auth
    ? (auth.can('edit', 'marketplace').allowed ||
       auth.can('approve', 'logistics_deliveries').allowed ||
       auth.can('approve', 'marketplace').allowed)
    : true;
  const canPlaceOrder = auth ? auth.can('view', 'marketplace').allowed : true;
  const canRedeemVoucher =
    roleId === 'farmer' || roleId === 'farm_manager' || roleId === 'platform_super_admin';

  const marketplace = state.extension.marketplace ?? SEED_MARKETPLACE_STATE;
  const herbalProducts = (state.extension.herbalNetwork ?? SEED_HERBAL_NETWORK).products.filter(
    (p) => p.approvedForListing,
  );
  const credit = state.extension.agriCredit ?? SEED_AGRI_CREDIT;
  const activeVouchers = credit.vouchers.filter((v) => v.status === 'Active' && v.remainingAmountUgx > 0);

  // Convert approved Herbal Network products into uniform MarketplaceListing view entries
  const combinedListings: MarketplaceListing[] = useMemo(() => {
    const herbalMapped: MarketplaceListing[] = herbalProducts.map((prod) => ({
      id: `herbal-mkt-${prod.id}`,
      category: 'herbal_products',
      sellerRole: 'herbal_team_member',
      sellerName: prod.supplier,
      region: prod.source,
      title: prod.name,
      breedOrSpec: `${prod.category.replace('_', ' ')} · ${prod.processingMethod}`,
      quantityAvailable: prod.quantity,
      unit: prod.unit,
      unitPriceUgx: prod.unitPrice,
      images: ['images/card-herbs.jpg', 'images/herbal-mortar.jpg'],
      description: `${prod.qualityEvidence} — Only reviewer-approved herbal items appear in FLOCKORA Marketplace.`,
      traceability: {
        originLocation: prod.source,
        batchOrFlockRef: prod.batchCode,
        productionDate: 'Reviewed catalog',
        inspectionNote: `${prod.regulatoryStatus}. ${prod.qualityEvidence}`,
        verifiedOrigin: true,
      },
      createdAt: 'Approved catalog',
    }));
    return [...marketplace.listings, ...herbalMapped];
  }, [marketplace.listings, herbalProducts]);

  const [activeFilter, setActiveFilter] = useState<MarketFilterView>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Product Detail & Order Modal state
  const [selectedListing, setSelectedListing] = useState<MarketplaceListing | null>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [orderQty, setOrderQty] = useState('1');
  const [paymentMode, setPaymentMode] = useState<'Cash / Mobile Money (Simulated)' | 'Closed-Loop Agri-Credit Voucher'>('Cash / Mobile Money (Simulated)');
  const [selectedVoucherId, setSelectedVoucherId] = useState('');
  const [logisticsPartner, setLogisticsPartner] = useState(SEED_LOGISTICS_PARTNERS[0]!);
  const [destination, setDestination] = useState(farmCtx.activeFarmLocation || 'Kampala, Uganda');

  // Create Listing Modal (with multi-image upload!)
  const defaultSellerCategory: MarketplaceCategory =
    roleId === 'hatchery_operator'
      ? 'hatchery_chicks'
      : roleId === 'feed_input_supplier'
        ? 'feed_inputs'
        : roleId === 'veterinary_professional'
          ? 'veterinary_services'
          : roleId === 'herbal_team_member' || roleId === 'herbal_reviewer'
            ? 'herbal_products'
            : 'poultry_products';

  const [postOpen, setPostOpen] = useState(false);
  const [newCategory, setNewCategory] = useState<MarketplaceCategory>(defaultSellerCategory);
  const [newTitle, setNewTitle] = useState('');
  const [newSpec, setNewSpec] = useState('');
  const [newQty, setNewQty] = useState('25');
  const [newUnit, setNewUnit] = useState('tray');
  const [newPrice, setNewPrice] = useState('14000');
  const [newRegion, setNewRegion] = useState(farmCtx.activeFarmLocation || 'Kampala');
  const [newBatchRef, setNewBatchRef] = useState('FLOCK-A1');
  const [newInspectionNote, setNewInspectionNote] = useState(
    'Self-declared listing metadata; buyer inspection recommended before dispatch.',
  );
  const [newDesc, setNewDesc] = useState('');
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
  const photoUploadRef = useRef<HTMLInputElement | null>(null);

  const allowedSellerCategories = useMemo((): MarketplaceCategory[] => {
    if (roleId === 'platform_super_admin') {
      return ['poultry_products', 'hatchery_chicks', 'feed_inputs', 'herbal_products', 'veterinary_services'];
    }
    if (roleId === 'hatchery_operator') return ['hatchery_chicks'];
    if (roleId === 'feed_input_supplier') return ['feed_inputs'];
    if (roleId === 'veterinary_professional') return ['veterinary_services'];
    if (roleId === 'herbal_team_member' || roleId === 'herbal_reviewer') return ['herbal_products'];
    return ['poultry_products'];
  }, [roleId]);

  const categoryCounts = useMemo(
    () => ({
      all: combinedListings.length,
      poultry_products: combinedListings.filter((i) => i.category === 'poultry_products').length,
      hatchery_chicks: combinedListings.filter((i) => i.category === 'hatchery_chicks').length,
      feed_inputs: combinedListings.filter((i) => i.category === 'feed_inputs').length,
      herbal_products: combinedListings.filter((i) => i.category === 'herbal_products').length,
      veterinary_services: combinedListings.filter((i) => i.category === 'veterinary_services').length,
    }),
    [combinedListings],
  );

  const filteredListings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return combinedListings.filter((item) => {
      if (activeFilter !== 'all' && item.category !== activeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.sellerName.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q) ||
        item.breedOrSpec.toLowerCase().includes(q) ||
        item.traceability.batchOrFlockRef.toLowerCase().includes(q)
      );
    });
  }, [combinedListings, activeFilter, searchTerm]);

  const chosenVoucher = activeVouchers.find((v) => v.id === selectedVoucherId) ?? activeVouchers[0];

  const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    setError('');
    const results: string[] = [];
    for (const file of files.slice(0, 4)) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const resized = await resizeProfilePhoto(file);
        results.push(resized);
      } catch {
        results.push(URL.createObjectURL(file));
      }
    }
    if (results.length > 0) {
      setUploadedPhotos((prev) => [...prev, ...results].slice(0, 5));
    }
    if (photoUploadRef.current) photoUploadRef.current.value = '';
  };

  const submitNewListing = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const qtyNum = Math.max(1, Number(newQty) || 0);
    const priceNum = Math.max(100, Number(newPrice) || 0);
    if (!newTitle.trim() || !newSpec.trim() || !newRegion.trim()) {
      setError('Enter a product title, specification/breed, and farm or store location.');
      return;
    }

    const sellerRoleMap: Record<MarketplaceCategory, MarketplaceListing['sellerRole']> = {
      poultry_products: 'farmer',
      hatchery_chicks: 'hatchery_operator',
      feed_inputs: 'feed_input_supplier',
      herbal_products: 'herbal_team_member',
      veterinary_services: 'veterinary_professional',
    };

    const listing: MarketplaceListing = {
      id: makeRecordId('mkt'),
      category: newCategory,
      sellerRole: sellerRoleMap[newCategory],
      sellerName: actor?.organizationName || farmCtx.activeFarmName || actor?.fullName || 'Verified Farm Seller',
      farmOrOrgId: actor?.organizationId || farmCtx.activeFarmId,
      region: newRegion.trim(),
      title: newTitle.trim(),
      breedOrSpec: newSpec.trim(),
      quantityAvailable: qtyNum,
      unit: newUnit.trim() || 'unit',
      unitPriceUgx: priceNum,
      images: uploadedPhotos.length > 0 ? uploadedPhotos : ['images/hero-chickens.jpg'],
      description: newDesc.trim() || `${newSpec.trim()} supplied directly with farm origin traceability.`,
      traceability: {
        originLocation: newRegion.trim(),
        batchOrFlockRef: newBatchRef.trim() || 'SELF-DECLARED-BATCH',
        productionDate: new Date().toISOString().slice(0, 10),
        inspectionNote: newInspectionNote.trim(),
        verifiedOrigin: false,
      },
      supportsAgriCreditVoucher: newCategory === 'feed_inputs' || newCategory === 'hatchery_chicks',
      voucherCategory: newCategory === 'hatchery_chicks' ? 'day_old_chicks' : 'feed_input',
      createdAt: new Date().toISOString().slice(0, 10),
    };

    dispatch({
      type: 'add-market-listing',
      listing,
      audit: makeAudit('Marketplace listing published', `${listing.title} (${listing.sellerName})`),
    });

    setPostOpen(false);
    setNewTitle('');
    setNewSpec('');
    setNewDesc('');
    setUploadedPhotos([]);
    setError('');
    setActiveFilter(newCategory);
    setFeedback(`Published "${listing.title}" with ${listing.images.length} photo(s) to FLOCKORA Marketplace.`);
  };

  const openListingModal = (listing: MarketplaceListing) => {
    setSelectedListing(listing);
    setGalleryIndex(0);
    setOrderQty('1');
    setPaymentMode('Cash / Mobile Money (Simulated)');
    setError('');
  };

  const handlePlaceOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedListing) return;
    const qty = Math.max(1, Math.min(selectedListing.quantityAvailable || 1, Number(orderQty) || 1));
    const total = qty * selectedListing.unitPriceUgx;
    if (!destination.trim()) {
      setError('Enter a delivery destination.');
      return;
    }

    if (paymentMode === 'Closed-Loop Agri-Credit Voucher') {
      if (!canRedeemVoucher) {
        setError('Only authorized farmers or farm managers can redeem farm Agri-Credit vouchers.');
        return;
      }
      if (!selectedListing.supportsAgriCreditVoucher) {
        setError('Closed-loop Agri-Credit vouchers apply only to approved feed, inputs, or hatchery chicks.');
        return;
      }
      if (!chosenVoucher || chosenVoucher.remainingAmountUgx < total) {
        setError('Insufficient active Agri-Credit Voucher balance for this order total.');
        return;
      }
    }

    const now = `Today · ${currentTimeLabel()}`;
    const order: MarketplaceOrder = {
      id: makeRecordId('ord'),
      listingId: selectedListing.id,
      listingTitle: selectedListing.title,
      category: selectedListing.category,
      sellerName: selectedListing.sellerName,
      buyerName: actor?.fullName ? `${actor.fullName} (${actor.organizationName})` : farmCtx.activeFarmName,
      quantity: qty,
      unit: selectedListing.unit,
      totalAmountUgx: total,
      paymentMethod: paymentMode,
      voucherId: paymentMode === 'Closed-Loop Agri-Credit Voucher' ? chosenVoucher?.id : undefined,
      logisticsPartner,
      deliveryDestination: destination.trim(),
      status: 'Pending confirmation',
      createdAt: now,
      updatedAt: now,
    };

    dispatch({
      type: 'place-market-order',
      order,
      voucherRedemption:
        paymentMode === 'Closed-Loop Agri-Credit Voucher' && chosenVoucher
          ? {
              id: makeRecordId('red'),
              voucherId: chosenVoucher.id,
              supplierName: selectedListing.sellerName,
              itemTitle: `${selectedListing.title} x${qty}`,
              amountUgx: total,
              redeemedAt: now,
            }
          : undefined,
      audit: makeAudit(
        'Marketplace order placed',
        `${order.id} · ${order.listingTitle} x${qty} · UGX ${total.toLocaleString()} (${paymentMode})`,
      ),
    });

    setSelectedListing(null);
    setError('');
    setFeedback(`Order ${order.id} placed for UGX ${total.toLocaleString()} via ${logisticsPartner}.`);
  };

  const advanceOrderStatus = (ord: MarketplaceOrder, nextStatus: MarketplaceOrderStatus) => {
    dispatch({
      type: 'update-market-order-status',
      orderId: ord.id,
      status: nextStatus,
      updatedAt: `Today · ${currentTimeLabel()}`,
      audit: makeAudit('Marketplace order updated', `${ord.id} -> ${nextStatus}`),
    });
    setFeedback(`Order ${ord.id} updated to ${nextStatus}.`);
  };

  // Preserved buyer inquiry workflow cleanly stored in browser farm extension state
  const inquireBuyer = (buyerId: string) => {
    const nextBuyers = state.extension.buyers.map((buyer) =>
      buyer.id === buyerId ? { ...buyer, inquiries: buyer.inquiries + 1 } : buyer,
    );
    dispatch({
      type: 'update-extension',
      extension: {
        ...state.extension,
        buyers: nextBuyers,
      },
      audit: makeAudit('Buyer inquiry simulated', buyerId),
    });
    setFeedback('Local buyer off-take inquiry counter updated (no private farm files shared).');
  };

  return (
    <div className="page-stack">
      <section className="mkt-banner" aria-label="FLOCKORA Poultry Value-Chain Marketplace">
        <div>
          <Badge appearance="filled" color="success">FLOCKORA VALUE-CHAIN MARKETPLACE</Badge>
          <Title3 style={{ color: '#ffffff', display: 'block', marginTop: 8, fontSize: 24 }}>
            Poultry Products, Hatcheries, Feed, Herbs, Vets &amp; Logistics
          </Title3>
          <Body1 style={{ color: '#fff7ed', display: 'block', marginTop: 4 }}>
            Direct connections between farmers, commercial buyers, hatcheries, input suppliers, herbalists &amp; delivery fleets — with batch traceability and strict role separation.
          </Body1>
        </div>
        <div className="inline-actions" style={{ flexWrap: 'wrap' }}>
          {canCreateListing && (
            <Button
              appearance="primary"
              icon={<AddRegular />}
              style={{ background: '#ffffff', color: '#0f5629', fontWeight: 700 }}
              onClick={() => {
                setNewCategory(allowedSellerCategories[0] ?? 'poultry_products');
                setPostOpen(true);
                setError('');
              }}
            >
              Post Product / Service
            </Button>
          )}
          {navigate && (
            <Button
              appearance="secondary"
              icon={<PeopleRegular />}
              style={{ background: 'rgba(255,255,255,0.16)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.35)' }}
              onClick={() => navigate('/partners')}
            >
              Verify Sellers in Connect
            </Button>
          )}
        </div>
      </section>

      {/* Role Portal Switcher / Summary Strip (#6 Separate Buyer, Seller, Supplier & Logistics Portals) */}
      <Card className="panel-card">
        <CardHeader
          header={
            <div className="split-row wrap-row">
              <div className="inline-actions">
                <ShieldCheckmarkRegular style={{ color: '#15803d', fontSize: 18 }} />
                <strong>
                  Active Marketplace Role: {actor?.activeRoleId.replace(/_/g, ' ') ?? 'Farmer (Local Mode)'}
                </strong>
                <Badge appearance="tint" color={canCreateListing ? 'success' : 'informative'}>
                  {canCreateListing
                    ? `Authorized Seller Scope (${allowedSellerCategories.map((c) => MARKETPLACE_CATEGORY_LABELS[c]).join(', ')})`
                    : roleId === 'logistics_provider'
                      ? 'Logistics Dispatch Scope'
                      : 'Buyer Procurement Scope'}
                </Badge>
              </div>
              {navigate && (
                <div className="inline-actions" style={{ flexWrap: 'wrap' }}>
                  <Button size="small" appearance="outline" onClick={() => navigate('/portal/buyer')}>Buyer Portal</Button>
                  <Button size="small" appearance="outline" onClick={() => navigate('/portal/hatchery')}>Hatchery Portal</Button>
                  <Button size="small" appearance="outline" onClick={() => navigate('/portal/supplier')}>Supplier Portal</Button>
                  <Button size="small" appearance="outline" onClick={() => navigate('/portal/logistics')}>Logistics Portal</Button>
                </div>
              )}
            </div>
          }
          description="Sellers post only within their role-approved categories. Private farm finances and mortality ledgers are never exposed on public product cards."
        />
      </Card>

      <MessageBar intent="info">
        <MessageBarBody>
          <MessageBarTitle>Transparent Pricing, Simulated Settlements &amp; Traceability Truthfulness</MessageBarTitle>
          Prices and orders are interactive demonstration listings unless fulfilled on live backend gateways. Closed-loop Agri-Credit vouchers can ONLY be applied to verified feed inputs and hatchery chicks. No third-party quality certifications are claimed without verified lab or veterinary review.
        </MessageBarBody>
      </MessageBar>

      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      {/* Top Filter Pills Strip */}
      <div className="mkt-pill-bar">
        <div className="mkt-pills-group" role="tablist" aria-label="Marketplace Categories">
          {(
            [
              { id: 'all', label: `All (${categoryCounts.all})` },
              { id: 'poultry_products', label: `Poultry & Eggs (${categoryCounts.poultry_products})` },
              { id: 'hatchery_chicks', label: `Hatchery & Chicks (${categoryCounts.hatchery_chicks})` },
              { id: 'feed_inputs', label: `Feed & Equipment (${categoryCounts.feed_inputs})` },
              { id: 'herbal_products', label: `Herbal Products (${categoryCounts.herbal_products})` },
              { id: 'veterinary_services', label: `Veterinary Services (${categoryCounts.veterinary_services})` },
              { id: 'buyer_demand', label: `Buyer Demand (${state.extension.buyers.length})` },
              { id: 'orders_logistics', label: `Orders & Logistics (${marketplace.orders.length})` },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={activeFilter === pill.id}
              className={`mkt-filter-pill ${activeFilter === pill.id ? 'is-active' : ''}`}
              onClick={() => setActiveFilter(pill.id)}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {activeFilter !== 'buyer_demand' && activeFilter !== 'orders_logistics' && (
          <Input
            type="search"
            value={searchTerm}
            onChange={(_, d) => setSearchTerm(d.value)}
            placeholder="Search products, breeds, sellers..."
            style={{ flex: '1 1 260px', maxWidth: '340px' }}
            aria-label="Search marketplace listings"
          />
        )}
      </div>

      {/* Photo-Led Visual Product Cards Grid */}
      {activeFilter !== 'buyer_demand' && activeFilter !== 'orders_logistics' && (
        <section className="mkt-product-grid" aria-label="Marketplace Products">
          {filteredListings.map((item) => (
            <article className="mkt-card" key={item.id}>
              <div className="mkt-card-media">
                <img
                  src={resolveMediaSrc(item.images[0] ?? 'images/hero-chickens.jpg')}
                  alt={item.title}
                />
                <span className="mkt-badge-tl">{MARKETPLACE_CATEGORY_LABELS[item.category]}</span>
                <span className="mkt-badge-tr">
                  Stock: {item.quantityAvailable} {item.unit}
                </span>
                {item.images.length > 1 && (
                  <span className="mkt-badge-photos">+{item.images.length - 1} photos</span>
                )}
              </div>

              <div className="mkt-card-body">
                <span className="mkt-card-title">{item.title}</span>
                <span className="mkt-card-seller">
                  <LocationRegular fontSize={14} />
                  {item.sellerName} · {item.region}
                </span>
                <Caption1>{item.breedOrSpec}</Caption1>
                <span className="mkt-card-stock">
                  Batch: {item.traceability.batchOrFlockRef} ·{' '}
                  {item.traceability.verifiedOrigin ? 'Origin Linked' : 'Self-Declared'}
                </span>
                <div className="mkt-card-price">
                  UGX {item.unitPriceUgx.toLocaleString()} <small>/ {item.unit}</small>
                </div>
                {item.supportsAgriCreditVoucher && (
                  <Badge appearance="tint" color="success" icon={<WalletRegular />}>
                    Agri-Credit Voucher Eligible
                  </Badge>
                )}

                <div className="mkt-card-cta">
                  <Button
                    appearance="primary"
                    style={{ width: '100%' }}
                    disabled={!canPlaceOrder}
                    onClick={() => openListingModal(item)}
                  >
                    View Details &amp; Order
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Buyer Offtake Demand Board (Preserves existing market buyer inquiry tests & flows) */}
      {(activeFilter === 'all' || activeFilter === 'buyer_demand') && (
        <section className="page-stack">
          <SectionHeading
            title="Commercial Buyer Off-Take Demand"
            icon={<BuildingRegular />}
          />
          <div className="buyer-grid">
            {state.extension.buyers.map((buyer) => (
              <Card className="buyer-card" key={buyer.id}>
                <div className="row-title">
                  <strong>{buyer.name}</strong>
                  <Badge appearance="tint">{buyer.region}</Badge>
                </div>
                <p>{buyer.demand}</p>
                <div className="buyer-price">
                  UGX {buyer.indicativePrice.toLocaleString()} <small>/ {buyer.unit}</small>
                </div>
                <Body1>{buyer.product}</Body1>
                <Button appearance="primary" onClick={() => inquireBuyer(buyer.id)}>
                  Simulate inquiry{buyer.inquiries ? ` · ${buyer.inquiries}` : ''}
                </Button>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Orders, Transactions, Agri-Credit Redemptions & Logistics Dispatch */}
      {(activeFilter === 'all' || activeFilter === 'orders_logistics') && (
        <section className="page-stack">
          <SectionHeading
            title="Orders, Transactions & Logistics Dispatch"
            icon={<VehicleTruckRegular />}
            action={
              activeVouchers.length > 0 ? (
                <Badge appearance="filled" color="success">
                  {activeVouchers.length} Active Agri-Credit Voucher ({activeVouchers[0]!.id}: UGX {activeVouchers[0]!.remainingAmountUgx.toLocaleString()})
                </Badge>
              ) : undefined
            }
          />
          <Card className="panel-card">
            <div className="fc-table-wrap">
              <Table aria-label="Marketplace orders and logistics">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Order ID</TableHeaderCell>
                    <TableHeaderCell>Product / Service</TableHeaderCell>
                    <TableHeaderCell>Seller / Buyer</TableHeaderCell>
                    <TableHeaderCell>Amount &amp; Settlement</TableHeaderCell>
                    <TableHeaderCell>Logistics &amp; Destination</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Workflow Actions</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {marketplace.orders.map((ord) => (
                    <TableRow key={ord.id}>
                      <TableCell><code>{ord.id}</code></TableCell>
                      <TableCell>
                        <strong>{ord.listingTitle}</strong>
                        <Caption1 style={{ display: 'block' }}>{ord.quantity} {ord.unit}</Caption1>
                      </TableCell>
                      <TableCell>
                        <Caption1 style={{ display: 'block' }}>From: {ord.sellerName}</Caption1>
                        <Caption1 style={{ display: 'block' }}>To: {ord.buyerName}</Caption1>
                      </TableCell>
                      <TableCell>
                        <strong>UGX {ord.totalAmountUgx.toLocaleString()}</strong>
                        <Caption1 style={{ display: 'block' }}>{ord.paymentMethod}</Caption1>
                      </TableCell>
                      <TableCell>
                        <Caption1 style={{ display: 'block' }}><strong>{ord.logisticsPartner}</strong></Caption1>
                        <Caption1 style={{ display: 'block' }}>{ord.deliveryDestination}</Caption1>
                      </TableCell>
                      <TableCell>
                        <Badge
                          appearance="filled"
                          style={{ whiteSpace: 'nowrap' }}
                          color={
                            ord.status === 'Delivered'
                              ? 'success'
                              : ord.status === 'Dispatched / In transit'
                                ? 'brand'
                                : 'warning'
                          }
                        >
                          {ord.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {canUpdateOrders ? (
                          <div className="inline-actions">
                            {ord.status === 'Pending confirmation' && (
                              <Button size="small" appearance="primary" style={{ whiteSpace: 'nowrap' }} onClick={() => advanceOrderStatus(ord, 'Confirmed by seller')}>
                                Confirm Order
                              </Button>
                            )}
                            {ord.status === 'Confirmed by seller' && (
                              <Button size="small" appearance="primary" style={{ whiteSpace: 'nowrap' }} onClick={() => advanceOrderStatus(ord, 'Dispatched / In transit')}>
                                Dispatch Logistics
                              </Button>
                            )}
                            {ord.status === 'Dispatched / In transit' && (
                              <Button size="small" appearance="secondary" style={{ whiteSpace: 'nowrap' }} icon={<CheckmarkRegular />} onClick={() => advanceOrderStatus(ord, 'Delivered')}>
                                Mark Delivered
                              </Button>
                            )}
                          </div>
                        ) : (
                          <Caption1>Tracked ({ord.updatedAt})</Caption1>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {credit.redemptions.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <Caption1 style={{ fontWeight: 700, display: 'block', marginBottom: 6 }}>
                  Closed-Loop Agri-Credit Voucher Redemptions
                </Caption1>
                <div className="record-list">
                  {credit.redemptions.slice(0, 5).map((r) => (
                    <div className="record-row record-row--compact" key={r.id}>
                      <div className="record-row__icon"><WalletRegular /></div>
                      <div className="record-row__main">
                        <strong>{r.itemTitle} · {r.supplierName}</strong>
                        <Caption1>Voucher {r.voucherId} · UGX {r.amountUgx.toLocaleString()} · {r.redeemedAt}</Caption1>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </section>
      )}

      {/* Modal 1: Product Traceability Details & Order Placement */}
      <AppDialog
        open={selectedListing !== null}
        title={selectedListing?.title ?? 'Product Details & Order'}
        description={
          selectedListing
            ? `${selectedListing.sellerName} · ${selectedListing.region} (${MARKETPLACE_CATEGORY_LABELS[selectedListing.category]})`
            : undefined
        }
        onClose={() => { setSelectedListing(null); setError(''); }}
        actions={<></>}
      >
        {selectedListing && (
          <form className="dialog-form" onSubmit={handlePlaceOrder}>
            <div>
              <img
                src={resolveMediaSrc(selectedListing.images[galleryIndex] ?? selectedListing.images[0] ?? 'images/hero-chickens.jpg')}
                alt={selectedListing.title}
                style={{ width: '100%', maxHeight: 210, objectFit: 'cover', borderRadius: 10 }}
              />
              {selectedListing.images.length > 1 && (
                <div className="mkt-gallery-strip" role="group" aria-label="Product photo gallery">
                  {selectedListing.images.map((imgUrl, idx) => (
                    <img
                      key={`${selectedListing.id}-img-${idx}`}
                      src={resolveMediaSrc(imgUrl)}
                      alt={`${selectedListing.title} photo ${idx + 1}`}
                      className={`mkt-gallery-thumb ${idx === galleryIndex ? 'is-active' : ''}`}
                      onClick={() => setGalleryIndex(idx)}
                    />
                  ))}
                </div>
              )}
            </div>

            <Body1>{selectedListing.description}</Body1>

            {/* Transparent Traceability & Verification Truthfulness Panel */}
            <Card className="panel-card" style={{ background: '#f8fafc' }}>
              <CardHeader
                header={<strong>Origin &amp; Batch Traceability</strong>}
                action={
                  <Badge appearance="filled" color={selectedListing.traceability.verifiedOrigin ? 'success' : 'warning'}>
                    {selectedListing.traceability.verifiedOrigin ? 'Origin Linked' : 'Self-Declared Origin'}
                  </Badge>
                }
              />
              <Caption1 style={{ display: 'block' }}>Origin: {selectedListing.traceability.originLocation}</Caption1>
              <Caption1 style={{ display: 'block' }}>Batch / Flock Ref: {selectedListing.traceability.batchOrFlockRef}</Caption1>
              <Caption1 style={{ display: 'block' }}>Production Date: {selectedListing.traceability.productionDate}</Caption1>
              <Caption1 style={{ display: 'block', marginTop: 4 }}>{selectedListing.traceability.inspectionNote}</Caption1>
            </Card>

            <div className="filters-row">
              <Field label={`Quantity (${selectedListing.unit}, max ${selectedListing.quantityAvailable})`} required>
                <Input
                  type="number"
                  min={1}
                  max={Math.max(1, selectedListing.quantityAvailable)}
                  value={orderQty}
                  onChange={(_, d) => setOrderQty(d.value)}
                />
              </Field>
              <Field label="Order Total">
                <Input
                  readOnly
                  value={`UGX ${(Math.max(1, Number(orderQty) || 1) * selectedListing.unitPriceUgx).toLocaleString()}`}
                />
              </Field>
            </div>

            <div className="filters-row">
              <Field label="Settlement method">
                <Select
                  value={paymentMode}
                  onChange={(_, d) =>
                    setPaymentMode(d.value as 'Cash / Mobile Money (Simulated)' | 'Closed-Loop Agri-Credit Voucher')
                  }
                >
                  <option value="Cash / Mobile Money (Simulated)">Cash / Mobile Money (Simulated)</option>
                  {selectedListing.supportsAgriCreditVoucher && canRedeemVoucher && activeVouchers.length > 0 && (
                    <option value="Closed-Loop Agri-Credit Voucher">Closed-Loop Agri-Credit Voucher</option>
                  )}
                </Select>
              </Field>

              <Field label="Logistics provider">
                <Select value={logisticsPartner} onChange={(_, d) => setLogisticsPartner(d.value)}>
                  {SEED_LOGISTICS_PARTNERS.map((lp) => (
                    <option key={lp} value={lp}>{lp}</option>
                  ))}
                </Select>
              </Field>
            </div>

            {paymentMode === 'Closed-Loop Agri-Credit Voucher' && activeVouchers.length > 0 && (
              <Field label="Select Agri-Credit Voucher">
                <Select value={chosenVoucher?.id ?? ''} onChange={(_, d) => setSelectedVoucherId(d.value)}>
                  {activeVouchers.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.id} · Balance UGX {v.remainingAmountUgx.toLocaleString()} ({v.issuerInstitution})
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            <Field label="Delivery destination" required>
              <Input value={destination} onChange={(_, d) => setDestination(d.value)} />
            </Field>

            {error ? <FormError>{error}</FormError> : null}

            <div className="dialog-actions">
              <Button type="button" appearance="secondary" onClick={() => setSelectedListing(null)}>
                Cancel
              </Button>
              <Button type="submit" appearance="primary" icon={<ShoppingBagRegular />}>
                Place Order
              </Button>
            </div>
          </form>
        )}
      </AppDialog>

      {/* Modal 2: Post Farm / Supplier Listing with Multi-Image Upload */}
      <AppDialog
        open={postOpen}
        title="Post Marketplace Product or Service"
        description="Listings are strictly scoped to your active role. Upload one or more product photos (stored offline safely)."
        onClose={() => { setPostOpen(false); setError(''); }}
        actions={<></>}
      >
        <form className="dialog-form" onSubmit={submitNewListing}>
          <Field label="Listing category" required>
            <Dropdown
              value={MARKETPLACE_CATEGORY_LABELS[newCategory]}
              selectedOptions={[newCategory]}
              onOptionSelect={(_, d) => {
                if (d.optionValue) setNewCategory(d.optionValue as MarketplaceCategory);
              }}
            >
              {allowedSellerCategories.map((cat) => (
                <Option key={cat} value={cat} text={MARKETPLACE_CATEGORY_LABELS[cat]}>
                  {MARKETPLACE_CATEGORY_LABELS[cat]}
                </Option>
              ))}
            </Dropdown>
          </Field>

          <Field label="Product or service title" required>
            <Input
              value={newTitle}
              onChange={(_, d) => setNewTitle(d.value)}
              placeholder="e.g. Fresh Kuroiler Table Eggs (30-Egg Trays)"
            />
          </Field>

          <Field label="Breed, grade, or specification" required>
            <Input
              value={newSpec}
              onChange={(_, d) => setNewSpec(d.value)}
              placeholder="e.g. Grade A · Vaccinated Layer Flock"
            />
          </Field>

          <div className="filters-row">
            <Field label="Available quantity" required>
              <Input type="number" min={1} value={newQty} onChange={(_, d) => setNewQty(d.value)} />
            </Field>
            <Field label="Unit (tray, bird, kg, bag, visit)" required>
              <Input value={newUnit} onChange={(_, d) => setNewUnit(d.value)} />
            </Field>
            <Field label="Unit price (UGX)" required>
              <Input type="number" min={100} value={newPrice} onChange={(_, d) => setNewPrice(d.value)} />
            </Field>
          </div>

          <div className="filters-row">
            <Field label="Origin / delivery region" required>
              <Input value={newRegion} onChange={(_, d) => setNewRegion(d.value)} />
            </Field>
            <Field label="Batch or Flock Reference">
              <Input value={newBatchRef} onChange={(_, d) => setNewBatchRef(d.value)} />
            </Field>
          </div>

          <Field label="Traceability & quality note (never claim unverified certifications)">
            <Input value={newInspectionNote} onChange={(_, d) => setNewInspectionNote(d.value)} />
          </Field>

          <Field label="Description">
            <Textarea value={newDesc} onChange={(_, d) => setNewDesc(d.value)} />
          </Field>

          {/* Multi-Image Upload Input & Live Thumbnail Previews */}
          <Field label="Upload product photos (multiple images supported)">
            <div style={{ display: 'grid', gap: 8 }}>
              <input
                ref={photoUploadRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                aria-label="Upload product photos"
                style={{ display: 'none' }}
              />
              <Button
                type="button"
                appearance="secondary"
                icon={<CameraRegular />}
                onClick={() => photoUploadRef.current?.click()}
              >
                Select Product Images ({uploadedPhotos.length}/5)
              </Button>

              {uploadedPhotos.length > 0 && (
                <div className="mkt-gallery-strip">
                  {uploadedPhotos.map((src, idx) => (
                    <div className="mkt-upload-preview-wrap" key={`upload-${idx}`}>
                      <img
                        src={src}
                        alt={`Uploaded product ${idx + 1}`}
                        className="mkt-gallery-thumb"
                      />
                      <button
                        type="button"
                        className="mkt-upload-remove"
                        aria-label={`Remove photo ${idx + 1}`}
                        onClick={() =>
                          setUploadedPhotos((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Field>

          {error ? <FormError>{error}</FormError> : null}

          <div className="dialog-actions">
            <Button type="button" appearance="secondary" onClick={() => setPostOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" appearance="primary" icon={<CheckmarkRegular />}>
              Publish Listing
            </Button>
          </div>
        </form>
      </AppDialog>

      <ValueChainStrip />
    </div>
  );
}
