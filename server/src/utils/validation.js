import mongoose from 'mongoose';

export function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

export function requireObjectId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    fail(`${label} must be a valid ID`);
  }
  return value;
}

export function requireText(value, label, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    fail(`${label} is required and must be ${maxLength} characters or fewer`);
  }
  return value.trim();
}

export function requireDate(value, label) {
  const date = new Date(value);
  if (value == null || value === '' || Number.isNaN(date.getTime())) {
    fail(`${label} must be a valid date`);
  }
  return date;
}

export function requireOptionalUrl(value, label) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string') fail(`${label} must be a valid HTTP or HTTPS URL`);
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol');
    return url.toString();
  } catch {
    fail(`${label} must be a valid HTTP or HTTPS URL`);
  }
}

export function dateRange(query) {
  const filter = {};
  if (query.dateFrom) filter.$gte = requireDate(query.dateFrom, 'dateFrom');
  if (query.dateTo) filter.$lte = requireDate(query.dateTo, 'dateTo');
  if (filter.$gte && filter.$lte && filter.$gte > filter.$lte) {
    fail('dateFrom cannot be after dateTo');
  }
  return filter;
}

export function pagination(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 50 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1) fail('page must be a positive whole number');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) fail('limit must be a whole number between 1 and 100');
  return { page, limit, skip: (page - 1) * limit };
}

export function paginationInfo(page, limit, total) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

export function adminOnly(authenticate, requireRole) {
  return [authenticate, requireRole('admin')];
}