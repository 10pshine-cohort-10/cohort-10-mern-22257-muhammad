import { NextFunction, Request, Response } from 'express';
import sinon, { SinonStub } from 'sinon';
import { AuthUser } from '../../src/types';

export interface FakeLog {
  info: SinonStub<unknown[], void>;
  warn: SinonStub<unknown[], void>;
}

export interface FakeRequest {
  body?: unknown;
  params: Record<string, string>;
  query: Record<string, unknown>;
  user?: AuthUser;
  log: FakeLog;
}

export interface FakeResponse<T> {
  status: SinonStub<[number], FakeResponse<T>>;
  json: SinonStub<[T], FakeResponse<T>>;
  end: SinonStub<[], FakeResponse<T>>;
  attachment: SinonStub<[string], FakeResponse<T>>;
}

export type FakeNext = SinonStub<[unknown?], void>;

export function fakeRequest(fields: Partial<Omit<FakeRequest, 'log'>> = {}): FakeRequest {
  return {
    params: {},
    query: {},
    ...fields,
    log: { info: sinon.stub<unknown[], void>(), warn: sinon.stub<unknown[], void>() },
  };
}

export function fakeResponse<T>(): FakeResponse<T> {
  const res: FakeResponse<T> = {
    status: sinon.stub<[number], FakeResponse<T>>(),
    json: sinon.stub<[T], FakeResponse<T>>(),
    end: sinon.stub<[], FakeResponse<T>>(),
    attachment: sinon.stub<[string], FakeResponse<T>>(),
  };
  res.status.returns(res);
  res.json.returns(res);
  res.end.returns(res);
  res.attachment.returns(res);
  return res;
}

export function fakeNext(): FakeNext {
  return sinon.stub<[unknown?], void>();
}

// Controllers take real Express types, so the fakes are cast at the call site
export const asRequest = (req: FakeRequest): Request => req as unknown as Request;
export const asResponse = <T>(res: FakeResponse<T>): Response<T> => res as unknown as Response<T>;
export const asNext = (next: FakeNext): NextFunction => next as unknown as NextFunction;
