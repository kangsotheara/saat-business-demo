import type {Account} from './auth.ts';
import {requestAgent, finishAppointment, appointmentDelay, type Appointment} from './sales-agent.ts';
import {launch, locationRecord,templates,type Template,edit} from './portfolio.ts';
import { configure, isBusiness, isUnit, preferences, type Unit, type BusinessState } from './workspaces.ts';
import { canManageMachine, type MachineTeamsByMarket } from './machine-access.ts';
import { businessDay, createDemo } from './data.ts';
import type { Alert, Bank, BusinessLocation, Currency, DeliveryAddress, IceSettingsByMachine, Lang, Machine, Market, Order, RevenueRecipient, Scenario, Ticket, WaterSettingsByMachine, Withdrawal } from './models.ts';
import { currencyForMarket, isMarket, languageForMarket, markets } from './markets.ts';
import { isWaterMachine, migrateCambodiaWaterSettings } from './water.ts';
import { defaultPaymentGatewaySettings, isPaymentGateway, type PaymentGatewaySettings } from './payment-gateways.ts';
import { taxProfile, type VietnamTaxProfile } from './vietnam-tax.ts';
import type { MeterReadingsByMarket, MeterReading } from './meter-readings.ts';
import { revenueRecipientLimit, type SplitNotices } from './revenue-sharing.ts';
import { validOperationSchedule, withinOperationHours, type OperationSchedule, type OperationTime } from './operation-schedule.ts';
import type { EvTariff } from './ev.ts';
import { applyPreviewRecord, applyPreviewRecords, previewPatch, type DeveloperPreviews } from './developer-preview.ts';

import { restoreVendingActivity, type VendingActivity } from './coffee-noodle.ts';

interface MarketActivity {
  lang: Lang;
  currency: Currency;
  read: string[];
  alerts: Alert[];
  cart: Record<string, number>;
  orders: Order[];
  deliveryAddresses: DeliveryAddress[];
  supplyCurrency?: Currency;
  tickets: Ticket[];
  customLocations: BusinessLocation[];
  machineLocations: Partial<Record<string, string | null>>;
  withdrawals: Withdrawal[];
  banks: Bank[];
  support: string[];
}

export interface DemoState extends MarketActivity, BusinessState {
  scanRecords?: import('./universal-qr.ts').ScanRecord[];
  prepaidByMarket?: Partial<Record<Market, import('./prepaid.ts').Prepaid>>;
  salesOwnerId: string;
  salesAppointments?: Appointment[];
  firstWater?:Market;
  market: Market;
  marketActivity: Partial<Record<Market, MarketActivity>>;
  machineTeamsByMarket: MachineTeamsByMarket;
  vendingByMarket: Partial<Record<Market, VendingActivity>>;
  scenario: Scenario;
  operationSchedulesByMarket: Partial<Record<Market, Record<string, OperationSchedule>>>;
  machineOperationsByMarket: Partial<Record<Market, Partial<Record<string, boolean>>>>;
  waterSettingsByMarket: Partial<Record<Market, WaterSettingsByMachine>>;
  iceSettingsByMarket: Partial<Record<Market, IceSettingsByMachine>>;
  meterReadingsByMarket: MeterReadingsByMarket;
  evPricesByMarket: Partial<Record<Market, Partial<Record<string, number | EvTariff>>>>;
  revenueRecipientsByMachine: Partial<Record<string, RevenueRecipient[]>>;
  splitNotices: SplitNotices;
  developerPreviews: DeveloperPreviews;
  paymentGatewaySettings: PaymentGatewaySettings;
  ownerName: string;
  ownerPhone: string;
  businessName: string;
  vietnamTaxProfile?: VietnamTaxProfile;
  preferences: { noticeMachine: boolean; noticePayment: boolean; noticeOrder: boolean };
  signedOut: boolean;
}

function startingActivity(market: Market): MarketActivity {
  return {
    lang: markets[market].lang, currency: markets[market].currency, read: ['A-6','A-7','A-8','A-9','A-10'],
    cart: {}, alerts: [], orders: [], deliveryAddresses: [], tickets: [], withdrawals: [], customLocations: [], machineLocations: {}, support: [],
    banks: [{ id:'bank-demo-1', name:'Demo Bank', suffix:'2048' }],
  };
}

export const defaultState: DemoState = {
  salesOwnerId: crypto.randomUUID(), ...startingActivity('KH'), market: 'KH', marketActivity: {}, machineTeamsByMarket: {}, vendingByMarket: {}, scenario: 'normal', waterSettingsByMarket: {}, iceSettingsByMarket: {},
  operationSchedulesByMarket: {}, machineOperationsByMarket: {}, meterReadingsByMarket: {},
  evPricesByMarket: {}, revenueRecipientsByMachine: {}, splitNotices: {},
  developerPreviews: {},
  paymentGatewaySettings: defaultPaymentGatewaySettings,
  ownerName: '', ownerPhone: '', businessName: 'SAAT Business', signedOut: false,
  preferences: { noticeMachine:true, noticePayment:true, noticeOrder:true },
};
const key = 'saat-business-super-v2';
const workspaceKey = (account?:Account)=>account ? key+':owner:'+account.id : key;

export function previewAccount(state: DemoState) {
  return { id: 'account', ownerName: state.ownerName, businessName: state.businessName, preferences: state.preferences, support: state.support,
    ...(state.market === 'KH' ? { paymentGatewaySettings: state.paymentGatewaySettings } : {}),
    ...(state.vietnamTaxProfile ? { vietnamTaxProfile: state.vietnamTaxProfile } : {}) };
}

export function applyPreviewAccount(state: DemoState): DemoState {
  const preview = state.developerPreviews;
  const { id: _id, ...profile } = applyPreviewRecord(previewAccount(state), previewPatch(preview, state.market, 'account', 'account'));
  const paymentGatewaySettings = profile.paymentGatewaySettings ?? state.paymentGatewaySettings;
  const overrides = { ...paymentGatewaySettings.overrides };
  const machines = preview[state.market]?.records?.machines ?? {};
  for (const [id, fields] of Object.entries(machines)) {
    const gateway = fields['preview.gateway'];
    if (isPaymentGateway(gateway)) overrides[id] = gateway;
    else if (gateway === '') delete overrides[id];
  }
  return {
    ...state, ...profile, paymentGatewaySettings: { ...paymentGatewaySettings, overrides },
    banks: applyPreviewRecords(state.banks, preview, state.market, 'banks'),
    withdrawals: applyPreviewRecords(state.withdrawals, preview, state.market, 'withdrawals'),
  };
}

export function storedRevenueRecipients(state: DemoState, machine: Machine) {
  return state.revenueRecipientsByMachine[machine.id] ?? state.waterSettingsByMarket.KH?.[machine.id]?.recipients ?? machine.water?.defaults.recipients ?? [];
}

export function previewRevenueRecords(state: DemoState, machine: Machine) {
  return storedRevenueRecipients(state, machine).map(recipient => {
    const id = machine.id + '/' + recipient.userId;
    return applyPreviewRecord({ id, machineId: machine.id, name: recipient.userId, percent: recipient.basisPoints / 100 },
      previewPatch(state.developerPreviews, state.market, 'revenueRecipients', id));
  });
}

export function machineRevenueRecipients(state: DemoState, machine: Machine): RevenueRecipient[] {
  if (!markets[state.market].revenueSplit) return [];
  const stored = storedRevenueRecipients(state, machine);
  if (!state.developerPreviews[state.market]?.records?.revenueRecipients) return stored;
  const preview = previewRevenueRecords(state, machine).map(record => ({ userId: record.name, basisPoints: Math.round(record.percent * 100) }));
  return preview.every(item => item.basisPoints >= 0) &&
    preview.reduce((sum, item) => sum + item.basisPoints, 0) <= revenueRecipientLimit(machine)
    ? preview.filter(item => item.basisPoints > 0) : stored;
}

export function previewMeterRecords(state: DemoState, machineId: string) {
  return (state.meterReadingsByMarket[state.market]?.[machineId] ?? []).map(reading => {
    const id = machineId + '/' + reading.day;
    const record = { id, machineId, day: reading.day, ...(reading.water && {
      water: { amount: reading.water.amount / 1000, unit: reading.water.unit },
    }), ...(reading.electricity === undefined ? {} : { electricity: reading.electricity / 1000 }) };
    return applyPreviewRecord(record, previewPatch(state.developerPreviews, state.market, 'meterReadings', id));
  });
}

export function machineMeterReadings(state: DemoState, machineId: string): MeterReading[] {
  return previewMeterRecords(state, machineId).map(({ day, water, electricity }) => ({
    day, water: water && { ...water, amount: Math.round(water.amount * 1000) },
    electricity: electricity === undefined ? undefined : Math.round(electricity * 1000),
  })).sort((a, b) => b.day.localeCompare(a.day));
}

export function machineOperationEnabled(state: DemoState, machine: Machine): boolean {
  if (machine.preview?.operation === 'on') return true;
  if (machine.preview?.operation === 'off') return false;

  const saved = state.machineOperationsByMarket[state.market]?.[machine.id];
  if (typeof saved === 'boolean') return saved;
  // Older demos stored the operation setting alongside the water or ice price.
  if (machine.water) return state.waterSettingsByMarket[state.market]?.[machine.id]?.operationEnabled ?? machine.water.defaults.operationEnabled;
  if (machine.ice) return state.iceSettingsByMarket[state.market]?.[machine.id]?.operationEnabled ?? machine.ice.defaults.operationEnabled;
  return true;
}

export function setMachineOperation(state: DemoState, machine: Machine, enabled: boolean): DemoState {
  if (!canManageMachine(machine) || machine.status !== 'online' || machine.preview?.operation === 'on' || machine.preview?.operation === 'off' ||
    machineOperationEnabled(state, machine) === enabled) return state;
  const operations = state.machineOperationsByMarket;
  return {
    ...state,
    machineOperationsByMarket: {
      ...operations, [state.market]: { ...operations[state.market], [machine.id]: enabled },
    },
  };
}

export function machineOperationSchedule(state: DemoState, machineId: string) {
  const schedule = state.operationSchedulesByMarket[state.market]?.[machineId];
  return validOperationSchedule(schedule) ? schedule : undefined;
}

export function saveMachineOperationSchedule(state: DemoState, machine: Machine, schedule: OperationSchedule | null): DemoState {
  if (!canManageMachine(machine) || machine.status !== 'online' || (schedule !== null && !validOperationSchedule(schedule))) return state;
  const countrySchedules = { ...state.operationSchedulesByMarket[state.market] };
  if (schedule === null) delete countrySchedules[machine.id];
  else countrySchedules[machine.id] = schedule;
  return {
    ...state, operationSchedulesByMarket: { ...state.operationSchedulesByMarket, [state.market]: countrySchedules },
  };
}

export function machineOperatingState(state: DemoState, machine: Machine, operationTime: OperationTime) {
  if (!machineOperationEnabled(state, machine)) return 'operationOff';
  const schedule = machineOperationSchedule(state, machine.id);
  if (machine.preview?.operation !== 'on' && schedule && !withinOperationHours(schedule, operationTime)) {
    return 'operationScheduleOff';
  }
  return 'operationOn';
}

export function machineLocationOverride(state: DemoState, machine: Machine) {
  if (machine.preview?.locationName) return machine.preview.locationName;
  if (machine.kind === 'ice') return state.iceSettingsByMarket[state.market]?.[machine.id]?.locationName;
  if (machine.kind === 'water') return state.waterSettingsByMarket[state.market]?.[machine.id]?.locationName;
}

export function switchMarket(state: DemoState, market: Market): DemoState {
  if (state.market === market) return state;
  const { lang, currency, read, alerts, cart, orders, deliveryAddresses, supplyCurrency, tickets, customLocations, machineLocations, withdrawals, banks, support } = state;
  const { [market]: saved, ...inactive } = state.marketActivity;
  const activity = saved ?? startingActivity(market);
  return {
    ...state, ...activity, deliveryAddresses: activity.deliveryAddresses ?? [], supplyCurrency: activity.supplyCurrency,
    market, currency: currencyForMarket(market, activity.currency), lang: languageForMarket(market, activity.lang),
    marketActivity: { ...inactive, [state.market]: { lang, currency, read, alerts, cart, orders, deliveryAddresses, supplyCurrency, tickets, customLocations, machineLocations, withdrawals, banks, support } },
  };
}

export function trialState(query: string): DemoState | undefined {
  const options = new URLSearchParams(query);
  if (options.get('trial') !== '1') return;
  const market = options.get('market');
  const preview = isMarket(market) ? switchMarket(defaultState, market) : defaultState;
  const id = options.get('try') ?? '';
  let active=preview;
  if(id==='agent') active=finishAppointment(requestAgent(preview,0),appointmentDelay);
  if(id==='first')active=edit({...preview,firstWater:preview.market},r=>{r.units.home={name:'',template:'water',sites:['tk']}});
  const batch=id==='tour'?['wash','ev','car']:[id];
  for(const item of batch){
    if(templates.includes(item as Template)){
      const unit=item==='wash'||item==='ev'?item:`unit-${item}` as const;
      const site=locationRecord('sample-'+item,({wash:'Riverside',ev:'Central Station',car:'Lakeview'} as Record<string,string>)[item]??'Branch 01');
      const shared=id==='tour'&&item==='car'?active.customLocations.find(l=>l.id==='sample-ev'):undefined;
      active=launch(active,unit,item as Template,'',shared??site,true,!shared,businessDay(new Date()));
      if(id==='tour'&&item==='wash'){
        active=edit(active,r=>{
          r.units.wash!.sites.push('tk');
          r.filters.wash='';
          for(const entry of r.added.filter(item=>item.id==='SWASH-102'||item.id==='SWASH-104'))entry.site='tk'
        })
      }
      if(id!=='tour')active=configure(active,unit,'primary');
    }else if(isBusiness(item)){
      active=configure(active,item,'activate');
      if(id!=='tour')active=configure(active,item,'primary');
    }
  }
  return { ...active, lang: languageForMarket(preview.market, options.get('lang')) };
}

export const temporaryDemo = typeof window !== 'undefined' ? trialState(window.location.search) : undefined;

// Upgrade only the parsed demo snapshot. Retain machine identity and move timestamps
// across markets. A retired building is no longer a selectable machine location.
function restoreEquipment(state: DemoState) {
  const retiredSite = (id?: string | null) => id?.startsWith('building-');
  for (const market of ['KH','VN','LA'] as const) {
    const activity = market === state.market ? state : state.marketActivity[market];
    if (activity) {
      activity.customLocations = (activity.customLocations ?? []).filter(l => !retiredSite(l.id));
      for (const [id, site] of Object.entries(activity.machineLocations ?? {}))
        if (retiredSite(site)) activity.machineLocations[id] = null;
    }
    const r = state.registers?.[market];
    if (!r) continue;
    let recovered = false;
    const recover = (unit: Unit): Unit => {
      if (String(unit) !== 'property') return unit;
      recovered = true;
      return 'home';
    };
    for (const id of Object.keys(r.assigned)) r.assigned[id] = recover(r.assigned[id]);
    for (const p of [...r.added, ...Object.values(r.moves).flat(), ...r.expenses]) {
      p.unit = recover(p.unit);
      if (retiredSite(p.site)) p.site = null;
    }
    for (const [unit, info] of Object.entries(r.units)) {
      if (isUnit(unit) && info) info.sites = info.sites.filter(id => !retiredSite(id));
      else Reflect.deleteProperty(r.units,unit);
    }
    for (const [area, site] of Object.entries(r.filters))
      if (area === 'property' || retiredSite(site)) Reflect.deleteProperty(r.filters,area);
    if (recovered) {
      const prefs = preferences(state,market);
      if (!prefs.enabled.includes('home')) prefs.enabled.push('home');
      state.workspaces = {...state.workspaces,[market]:prefs};
    }
  }
  return state;
}

// Browser-local demo only. Production reads must apply server-side identity,
// market and machine permissions before returning any account data.
export const demoService = {
  read(account?:Account): DemoState {
    if (temporaryDemo) return temporaryDemo;
    const fresh:DemoState=account ? {
      ...switchMarket(defaultState,account.market),ownerPhone:account.phone,ownerName:account.phone,
      salesOwnerId:account.id,scenario:'empty',lang:'en'
    } : { ...defaultState, lang:'en' };
    try {
      const saved = localStorage.getItem(workspaceKey(account));
      if (!saved) return fresh;
      const { waterSettings: legacy, waterMarket: legacyMarket, ...stored } = JSON.parse(saved) as Partial<DemoState> & { waterSettings?: WaterSettingsByMachine; waterMarket?: Market };
      const byMarket = stored.waterSettingsByMarket ?? {};
      if (legacy && !byMarket.KH) {
        const migrated: WaterSettingsByMachine = {};
        for (const machine of createDemo(businessDay()).machines) {
          const previous = legacy[machine.id];
          if (previous && isWaterMachine(machine)) migrated[machine.id] = migrateCambodiaWaterSettings(machine, previous);
        }
        byMarket.KH = migrated;
      }
      const market = isMarket(stored.market) ? stored.market : 'KH';
      const state: DemoState = {
        ...fresh, ...stored, salesOwnerId:account?.id ?? stored.salesOwnerId ?? fresh.salesOwnerId, signedOut:false, waterSettingsByMarket: byMarket,
        deliveryAddresses: stored.deliveryAddresses ?? [],
        machineTeamsByMarket: stored.machineTeamsByMarket ?? {},
        operationSchedulesByMarket: stored.operationSchedulesByMarket ?? {},
        vendingByMarket: Object.fromEntries(Object.entries(stored.vendingByMarket ?? {}).map(([market, activity]) => [market, restoreVendingActivity(activity, isMarket(market) ? market : 'KH')])),
        machineOperationsByMarket: stored.machineOperationsByMarket ?? {},
        iceSettingsByMarket: stored.iceSettingsByMarket ?? {},
        meterReadingsByMarket: stored.meterReadingsByMarket ?? {},
        evPricesByMarket: stored.evPricesByMarket ?? {},
        revenueRecipientsByMachine: stored.revenueRecipientsByMachine ?? {},
        splitNotices: stored.splitNotices ?? {},
        developerPreviews: stored.developerPreviews ?? {},
        vietnamTaxProfile: taxProfile(stored.vietnamTaxProfile),
        market, marketActivity: stored.marketActivity ?? {}, currency: currencyForMarket(market, stored.currency),
        lang: languageForMarket(market, stored.lang),
        paymentGatewaySettings: {
          defaultGateway: isPaymentGateway(stored.paymentGatewaySettings?.defaultGateway)
            ? stored.paymentGatewaySettings.defaultGateway : defaultPaymentGatewaySettings.defaultGateway,
          overrides: stored.paymentGatewaySettings?.overrides ?? {},
        },
      };
      let migrated=restoreEquipment(state);
      if(!stored.registers)for(const market of ['KH','VN','LA'] as const){
        const enabled=state.workspaces?.[market]?.enabled;
        if(!enabled)continue;
        const assigned:Record<string,'wash'|'ev'>={};
        if(enabled.includes('wash'))assigned['WS-PH004']='wash';
        if(enabled.includes('ev'))assigned['EV-AE003']='ev';
        const temp=edit({...migrated,market},r=>{r.assigned=assigned});
        migrated={...migrated,registers:temp.registers};
      }
      return !isMarket(stored.market) && isMarket(legacyMarket) ? switchMarket(migrated, legacyMarket) : migrated;
    } catch {
      return fresh;
    }
  },
  persist(state: DemoState, account?:Account): boolean {
    if (temporaryDemo) return true;
    try {
      localStorage.setItem(workspaceKey(account), JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  },
  business(scenario: Scenario, today = businessDay(), market: Market = 'KH') {
    const menuTrial = !!temporaryDemo && new URLSearchParams(window.location.search).get('menuDemo') === '1';
    return createDemo(today, scenario, market, menuTrial);
  },
  makeId(prefix: string) {
    return prefix + '-' + crypto.randomUUID().slice(0, 8).toUpperCase();
  },
};

export function readPhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    const cleanup = () => URL.revokeObjectURL(url);
    img.onload = () => {
      const ratio = Math.min(1, 560 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      const ctx = canvas.getContext('2d');
      if (!ctx) { cleanup(); reject(new Error('Image encoding unavailable')); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      cleanup();
      resolve(canvas.toDataURL('image/jpeg', 0.77));
    };
    img.onerror = () => { cleanup(); reject(new Error('Unreadable image')); };
    img.src = url;
  });
}
