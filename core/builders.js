import { addDays } from './dates.js';

export const VAN_BASE_URL = __ENV.BASE_URL || 'http://localhost:8080/garuda-bumblebee/GA/van';

const DEFAULT_ROUTE = { from: 'CGK', to: 'DPS' };
const DEFAULT_PAX = { ADT: 1, CHD: 0, INF: 0 };

const OFFICE_CODE = __ENV.VAN_OFFICE_CODE || 'TANVA0001';
const AIRLINE_CODE = __ENV.VAN_AIRLINE_CODE || 'GA';
const OFFICE_PACKAGE = __ENV.VAN_OFFICE_PACKAGE || 'PRO';
const USERNAME = __ENV.VAN_USERNAME || 'nizan';
const DEFAULT_STAY_DAY = toNumber(__ENV.STAY_DAY, 0);

const PASSENGER_FIRST_NAME = __ENV.PASSENGER_FIRST_NAME || 'NIZAN Test';
const PASSENGER_LAST_NAME = __ENV.PASSENGER_LAST_NAME || 'VOLTRAS Test';
const PASSENGER_TITLE = __ENV.PASSENGER_TITLE || 'MR';

const CONTACT_FIRST_NAME = __ENV.CONTACT_FIRST_NAME || 'NYDO';
const CONTACT_LAST_NAME = __ENV.CONTACT_LAST_NAME || 'NYDO';
const AGENT_FIRST_NAME = __ENV.AGENT_FIRST_NAME || 'OFFICE';
const AGENT_LAST_NAME = __ENV.AGENT_LAST_NAME || 'DEVELOPMENT';

const DEFAULT_PHONE = __ENV.PHONE_SEED || '6282114607504';
const DEFAULT_EMAIL = __ENV.EMAIL_SEED || 'amalia@voltras.co.id';
const AGENT_EMAIL = __ENV.AGENT_EMAIL || DEFAULT_EMAIL;

const COMPANY_NAME = __ENV.VAN_COMPANY_NAME || 'OFFICE DEVELOPMENT';
const COMPANY_ADDRESS = __ENV.VAN_COMPANY_ADDRESS || 'Jl. Boulevard Alsut No.37 Block.H-G';

function boolFromEnv(key, fallback = false) {
  const value = __ENV[key];
  if (value === undefined) return fallback;
  const normalized = String(value).trim().toLowerCase();
  return normalized === 'true' || normalized === '1';
}

function buildAttributes(scope, overrides = {}) {
  const base = {
    officeCode: OFFICE_CODE,
    airlineCode: AIRLINE_CODE,
    officePackage: OFFICE_PACKAGE,
    username: USERNAME,
    isInternational: boolFromEnv(`VAN_IS_INTERNATIONAL_${scope}`, boolFromEnv('VAN_IS_INTERNATIONAL', false)),
  };
  return Object.assign(base, overrides || {});
}

function normalizePax(pax = {}) {
  return {
    ADT: toNumber(pax.ADT, DEFAULT_PAX.ADT),
    CHD: toNumber(pax.CHD, DEFAULT_PAX.CHD),
    INF: toNumber(pax.INF, DEFAULT_PAX.INF),
  };
}

function toNumber(value, fallback = 0) {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function clone(value, fallback = {}) {
  return JSON.parse(JSON.stringify(value !== undefined ? value : fallback));
}

function computeGoDate(overrides = {}) {
  if (overrides.goDate instanceof Date) return overrides.goDate;
  const offset = toNumber(__ENV.GO_PLUS, 30);
  return addDays(new Date(), offset);
}

function computeBackDate(trip, overrides = {}) {
  if (trip !== 'RETURN') return null;
  if (overrides.backDate instanceof Date) return overrides.backDate;
  const offset = toNumber(__ENV.RET_PLUS, 41);
  return addDays(new Date(), offset);
}

function shouldHaveBack(availability) {
  return Boolean(availability?.['return']) && toNumber(availability?.calBackDate, 0) > 0 && toNumber(availability?.calBackMonth, 0) > 0;
}

function segString(segment = {}, keys = [], fallback = '') {
  for (const key of keys) {
    if (segment[key] !== undefined && segment[key] !== null && segment[key] !== '') {
      return String(segment[key]);
    }
  }
  return fallback;
}

function segNumber(segment = {}, keys = [], fallback = 0) {
  for (const key of keys) {
    if (segment[key] !== undefined && segment[key] !== null && segment[key] !== '') {
      const parsed = Number(segment[key]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function normalizeSegment(segment = {}, availability, direction) {
  const goLeg = direction !== 'back';
  const defaultFrom = goLeg ? availability.cityFrom : availability.cityTo;
  const defaultTo = goLeg ? availability.cityTo : availability.cityFrom;
  const defaultDay = goLeg ? availability.calGoDate : availability.calBackDate || availability.calGoDate;
  const defaultMonth = goLeg ? availability.calGoMonth : availability.calBackMonth || availability.calGoMonth;

  return {
    flightNo: segString(segment, ['flightNo', 'flightNumber'], `${AIRLINE_CODE} ${goLeg ? '402' : '403'}`),
    hourDeparture: segNumber(segment, ['hourDeparture', 'departureHour'], 7),
    minuteDeparture: segNumber(segment, ['minuteDeparture', 'departureMinute'], 0),
    hourArrival: segNumber(segment, ['hourArrival', 'arrivalHour'], 10),
    minuteArrival: segNumber(segment, ['minuteArrival', 'arrivalMinute'], 0),
    calGoDate: segNumber(segment, ['calGoDate', 'calDate'], defaultDay || 0),
    calGoMonth: segNumber(segment, ['calGoMonth', 'calMonth'], defaultMonth || 0),
    clazz: segString(segment, ['clazz', 'classOfService', 'class'], 'Y'),
    cityFrom: segString(segment, ['cityFrom', 'from'], defaultFrom),
    cityTo: segString(segment, ['cityTo', 'to'], defaultTo),
    journeyNo: segNumber(segment, ['journeyNo', 'journeyNumber'], goLeg ? 1 : 2),
    cityPair: segment.cityPair ?? null,
    generalPurposeMap: clone(segment.generalPurposeMap || {}),
    airlineCode: segString(segment, ['airlineCode'], AIRLINE_CODE),
  };
}

function normalizeSegments(segments, availability, direction) {
  if (Array.isArray(segments) && segments.length > 0) {
    return segments.map(segment => normalizeSegment(segment, availability, direction));
  }

  if (direction === 'back' && !shouldHaveBack(availability)) {
    return [];
  }

  return [normalizeSegment({}, availability, direction)];
}

function normalizeFlightList(flights, availability) {
  if (!Array.isArray(flights) || !flights.length) return [];
  return flights.map(segment => {
    const direction = segment?.cityFrom === availability.cityTo && segment?.cityTo === availability.cityFrom ? 'back' : 'go';
    return normalizeSegment(segment, availability, direction);
  });
}

function defaultPassenger(index = 1, overrides = {}) {
  return {
    firstName: overrides.firstName || PASSENGER_FIRST_NAME,
    lastName: overrides.lastName || PASSENGER_LAST_NAME,
    dob: overrides.dob ?? null,
    type: overrides.type || 'ADULT',
    title: overrides.title || PASSENGER_TITLE,
    parent: overrides.parent ?? null,
    frequentFlyer: overrides.frequentFlyer ?? null,
    index: overrides.index ?? index,
    personalId: overrides.personalId ?? null,
    ssr: overrides.ssr ?? null,
    issuingCountry: overrides.issuingCountry ?? null,
    nationalityAsPerDocument: overrides.nationalityAsPerDocument ?? null,
    expiry: overrides.expiry ?? null,
    passportNumber: overrides.passportNumber ?? null,
    ticketNo: overrides.ticketNo ?? null,
    staffId: overrides.staffId ?? null,
  };
}

function normalizePassenger(passenger = {}, index = 1) {
  return defaultPassenger(index, passenger);
}

function normalizeContact(contact = {}, fallbackFirst, fallbackLast, fallbackPhone, fallbackEmail) {
  return {
    phone: contact.phone || fallbackPhone,
    firstName: contact.firstName || fallbackFirst,
    lastName: contact.lastName || fallbackLast,
    email: contact.email !== undefined ? contact.email : fallbackEmail,
    phoneType: contact.phoneType || 'OFFICE',
  };
}

function buildDupeIndex(existing, flights, passengers) {
  if (Array.isArray(existing) && existing.length) return existing;
  if (typeof existing === 'string' && existing) return [existing];

  const flight = flights && flights.length ? flights[0] : null;
  const pax = passengers && passengers.length ? passengers[0] : null;
  if (!flight || !pax) return [];

  const cleanName = `${String(pax.firstName || '').replace(/\s+/g, '')}${String(pax.lastName || '').replace(/\s+/g, '')}`;
  const identifier = `${flight.flightNo}|${flight.calGoDate}|${flight.calGoMonth}|${cleanName}`;
  return [identifier];
}

function deriveCityCodes(flights = []) {
  const codes = new Set();
  flights.forEach(f => {
    if (f.cityFrom) codes.add(f.cityFrom);
    if (f.cityTo) codes.add(f.cityTo);
  });
  return Array.from(codes);
}

export function buildAvailReq(route = DEFAULT_ROUTE, trip = 'ONEWAY', pax = DEFAULT_PAX, overrides = {}) {
  const normalizedRoute = Object.assign({}, DEFAULT_ROUTE, route || {});
  const normalizedPax = normalizePax(pax);

  const goDate = computeGoDate(overrides);
  const backDate = computeBackDate(trip, overrides);

  return {
    '@type': overrides['@type'] || 'com.voltras.van.airlineapi.request.AvailabilityRequest',
    cityFrom: overrides.cityFrom || normalizedRoute.from,
    cityTo: overrides.cityTo || normalizedRoute.to,
    calGoDate: overrides.calGoDate ?? goDate.getDate(),
    calGoMonth: overrides.calGoMonth ?? (goDate.getMonth() + 1),
    calBackDate: overrides.calBackDate ?? (backDate ? backDate.getDate() : 0),
    calBackMonth: overrides.calBackMonth ?? (backDate ? backDate.getMonth() + 1 : 0),
    numAdult: overrides.numAdult ?? normalizedPax.ADT,
    numChild: overrides.numChild ?? normalizedPax.CHD,
    numInfant: overrides.numInfant ?? normalizedPax.INF,
    attributes: buildAttributes('AVAIL', overrides.attributes),
    stayDay: overrides.stayDay ?? DEFAULT_STAY_DAY,
    'return': overrides.hasOwnProperty('return') ? overrides['return'] : trip === 'RETURN',
  };
}

export function buildFareReq({
  availabilityRequest,
  goFlight,
  backFlight,
  attributes,
  allFlights,
  totalAdult,
  totalChild,
  totalInfant,
  type = null,
  validFareRequest = true,
} = {}) {
  const availability = clone(availabilityRequest || buildAvailReq());

  const goSegments = normalizeSegments(goFlight, availability, 'go');
  const backSegments = normalizeSegments(backFlight, availability, 'back');

  const totals = {
    adult: totalAdult !== undefined ? totalAdult : availability.numAdult || 1,
    child: totalChild !== undefined ? totalChild : availability.numChild || 0,
    infant: totalInfant !== undefined ? totalInfant : availability.numInfant || 0,
  };

  const flights = Array.isArray(allFlights) && allFlights.length
    ? normalizeFlightList(allFlights, availability)
    : [...goSegments, ...backSegments];

  return {
    '@type': 'com.voltras.van.airlineapi.request.FareRequest',
    availabilityRequest: availability,
    goFlight: goSegments,
    backFlight: backSegments,
    type,
    totalAdult: totals.adult,
    totalChild: totals.child,
    totalInfant: totals.infant,
    attributes: Object.assign({}, buildAttributes('FARE'), attributes || {}),
    allFlights: flights,
    validFareRequest,
  };
}

export function buildBookingReq({
  availabilityRequest,
  fareRequest,
  flightGo,
  flightBack,
  listPassenger,
  contact,
  agentContact,
  attributes,
  company,
  npwp = null,
  percentCommission = 0,
  remoteAddress = null,
  dupeCheckIndex,
  allFlights,
} = {}) {
  const availability = clone(availabilityRequest || fareRequest?.availabilityRequest || buildAvailReq());
  const fare = fareRequest || buildFareReq({ availabilityRequest: availability });

  const goSegments = Array.isArray(flightGo) && flightGo.length
    ? flightGo.map(segment => normalizeSegment(segment, availability, 'go'))
    : clone(fare.goFlight);
  const backSegments = Array.isArray(flightBack) && flightBack.length
    ? flightBack.map(segment => normalizeSegment(segment, availability, 'back'))
    : clone(fare.backFlight);

  const passengers = Array.isArray(listPassenger) && listPassenger.length
    ? listPassenger.map((passenger, index) => normalizePassenger(passenger, index + 1))
    : [defaultPassenger(1)];

  const contactInfo = normalizeContact(contact, CONTACT_FIRST_NAME, CONTACT_LAST_NAME, DEFAULT_PHONE, DEFAULT_EMAIL);
  const agentInfo = normalizeContact(agentContact, AGENT_FIRST_NAME, AGENT_LAST_NAME, DEFAULT_PHONE, AGENT_EMAIL);

  const flights = Array.isArray(allFlights) && allFlights.length
    ? normalizeFlightList(allFlights, availability)
    : [...goSegments, ...backSegments];

  return {
    '@type': 'com.voltras.van.airlineapi.request.BookingRequest',
    flightGo: goSegments,
    flightBack: backSegments,
    listPassenger: passengers,
    contact: contactInfo,
    agentContact: agentInfo,
    numFrequentFlyer: 0,
    numChild: availability.numChild || 0,
    numInfant: availability.numInfant || 0,
    remoteAddress,
    avReq: availability,
    percentCommission,
    attributes: Object.assign({}, buildAttributes('BOOKING'), attributes || {}),
    npwp,
    companyAddress: company?.address || COMPANY_ADDRESS,
    companyName: company?.name || COMPANY_NAME,
    allFlights: flights,
    allAdultPassenger: passengers.filter(p => p.type === 'ADULT'),
    allChildPassenger: passengers.filter(p => p.type === 'CHILD'),
    allInfantPassenger: passengers.filter(p => p.type === 'INFANT'),
    dupeCheckIndex: buildDupeIndex(dupeCheckIndex, flights, passengers),
    allCityCodesFromFlight: deriveCityCodes(flights),
  };
}

export function buildRetrieveReq(bookingCode, overrides = {}) {
  return {
    '@type': 'com.voltras.van.airlineapi.request.RetrieveRequest',
    bookingCode,
    noofpage: overrides.noofpage ?? 1,
    bookingDate: overrides.bookingDate ?? null,
    firstName: overrides.firstName || PASSENGER_FIRST_NAME.split(' ')[0] || 'NIZAN',
    lastName: overrides.lastName || PASSENGER_LAST_NAME.split(' ')[0] || 'TEST',
    email: overrides.email ?? '',
    forRelocation: overrides.forRelocation ?? false,
    bookingId: overrides.bookingId ?? null,
    attributes: Object.assign({}, buildAttributes('RETRIEVE'), overrides.attributes || {}),
  };
}
