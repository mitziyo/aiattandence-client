'use client';
import { ApolloClient, HttpLink, InMemoryCache, gql, type DocumentNode } from '@apollo/client';
import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';
import { z } from 'zod';
import { reportSchema, sessionSchema, snapshotSchema, type Resolution } from './schemas';

export class ApolloApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
let singleton: ApolloClient | undefined;
export function getApolloClient() {
  singleton ??= new ApolloClient({
    link: new HttpLink({ uri: '/api/v1/graphql', credentials: 'same-origin' }),
    cache: new InMemoryCache(),
    // TanStack Query owns dashboard state. Avoid a second mutable snapshot cache.
    defaultOptions: { query: { fetchPolicy: 'no-cache' }, mutate: { fetchPolicy: 'no-cache' } },
  });
  return singleton;
}
const SNAPSHOT = gql`fragment AttendanceSnapshot on Snapshot {
  state cursorMs rows { studentId studentCode status firstSeenAt }
  reviews { id tMs state } summary { present late absent pending attendanceRate }
}`;
const SESSION = gql`fragment AttendanceSession on Session {
  sessionId videoUrl durationMs overlays { tMs boxes { x y width height state studentCode } }
  snapshot { ...AttendanceSnapshot }
} ${SNAPSHOT}`;
const CREATE = gql`mutation CreateSession($launchKey: ID!) { createSession(launchKey: $launchKey) { ...AttendanceSession } } ${SESSION}`;
const READ = gql`query GetSession($id: ID!) { session(id: $id) { ...AttendanceSession } } ${SESSION}`;
const ADVANCE = gql`mutation AdvanceSession($id: ID!, $throughMs: Int!) { advanceSession(id: $id, throughMs: $throughMs) { ...AttendanceSnapshot } } ${SNAPSHOT}`;
const RESOLVE = gql`mutation ResolveReview($id: ID!, $reviewId: ID!, $input: ReviewInput!) { resolveReview(id: $id, reviewId: $reviewId, input: $input) { ...AttendanceSnapshot } } ${SNAPSHOT}`;
const FINALIZE = gql`mutation FinalizeSession($id: ID!) { finalizeSession(id: $id) { ...AttendanceSnapshot } } ${SNAPSHOT}`;
const REPORT = gql`query GetReport($id: ID!) { report(id: $id) { snapshot { ...AttendanceSnapshot } history { date attendanceRate } historyKind date } } ${SNAPSHOT}`;

async function execute<T>(document: DocumentNode, variables: Record<string, unknown>, field: string, schema: z.ZodType<T>, mutation: boolean): Promise<T> {
  try {
    const client = getApolloClient();
    const result = mutation ? await client.mutate<Record<string, unknown>>({ mutation: document, variables }) : await client.query<Record<string, unknown>>({ query: document, variables });
    const parsed = schema.safeParse(result.data?.[field]);
    if (!parsed.success) throw new ApolloApiError(502, 'INVALID_RESPONSE', '서버 응답 형식이 올바르지 않습니다.');
    return parsed.data;
  } catch (error) {
    if (error instanceof ApolloApiError) throw error;
    if (CombinedGraphQLErrors.is(error)) {
      const first = error.errors[0];
      throw new ApolloApiError(Number(first.extensions?.status || 400), String(first.extensions?.code || 'GRAPHQL_ERROR'), first.message);
    }
    if (ServerError.is(error)) throw new ApolloApiError(error.statusCode, 'SERVER', '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.');
    throw new ApolloApiError(0, 'NETWORK', '네트워크 연결을 확인하고 다시 시도해 주세요.');
  }
}
export const apolloApi = {
  launch: (key: string) => execute(CREATE, { launchKey: key }, 'createSession', sessionSchema, true),
  session: (id: string) => execute(READ, { id }, 'session', sessionSchema, false),
  advance: (id: string, throughMs: number) => execute(ADVANCE, { id, throughMs }, 'advanceSession', snapshotSchema, true),
  resolve: (id: string, reviewId: string, input: Resolution) => execute(RESOLVE, { id, reviewId, input }, 'resolveReview', snapshotSchema, true),
  finalize: (id: string) => execute(FINALIZE, { id }, 'finalizeSession', snapshotSchema, true),
  report: (id: string) => execute(REPORT, { id }, 'report', reportSchema, false),
};
