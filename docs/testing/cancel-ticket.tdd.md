# TDD Evidence Report — Cancel Ticket

## Source plan

No `*.plan.md` was provided. User journeys and the design (isolated `Refund` entity + outbox
dispatch) were derived and negotiated directly in conversation before any test was written for
the final design; two earlier draft designs were explicitly discarded by the user before RED was
locked in (see "Design iterations" below).

## User journeys

1. As an organizer, I want to define a refund policy per event (enabled or not, and a percentage),
   so that cancellations are refunded according to my terms.
2. As a user, I want to cancel my ticket and be refunded according to the event's refund policy,
   so that I get money back when the organizer allows it.
3. As an organizer/platform, when a ticket that had a rebate applied at purchase time gets
   cancelled, I want that rebate reclaimed, so that it isn't kept twice (once as a rebate, once
   folded into a full refund).
4. As a future feature (resale, upgrade — not implemented here), I want to reuse the same refund
   calculation and issuance logic, so that refund rules stay in one place.

## Design iterations (why the RED tests changed twice)

1. **First RED** (`da6b3d9`) put `refundedAmountInCents`/`rebateReclaimedAmountInCents` directly on
   `Ticket`, computed synchronously inline by `CancelTicketUseCase`. Discarded after the user
   pointed out refund logic would be reused by resale/upgrade use-cases and asked to isolate it.
2. **Second iteration** (design-only, no tests written) proposed a `RefundCalculator`
   "service" class. The user rejected the "service" pattern generally.
3. **Third iteration** (design-only) proposed a `RefundTicketUseCase` called directly from
   `CancelTicketUseCase`. The user raised the "use-case calling use-case" anti-pattern concern.
   Resolved by clarifying the pattern is only problematic when both are independent top-level
   entry points; renamed to `RefundIssuer` (no "UseCase" suffix) to make explicit it is an
   internal collaborator, not a route/CLI-bound entry point.
4. **Final design**, implemented and tested: `Refund` is a fully isolated entity with its own
   `RefundRepository`. `CancelTicketUseCase` never touches refund logic directly — it cancels the
   ticket, writes a `TicketCancelled` outbox message, and triggers `OutboxDispatcher.processPending()`
   inline (best-effort; failures are swallowed and the message stays unprocessed for retry).
   `OutboxDispatcher` routes `TicketCancelled` messages to `RefundIssuer`, which loads its own
   ticket/event data from just a `ticketId` and computes+persists the `Refund`. The user explicitly
   confirmed no real worker/queue was needed ("le but de ce repo est d'etre théorique... tant que
   la logique est la") — the outbox seam exists to demonstrate the pattern, not to be
   production-durable (no transactional outbox guarantee across process crashes).

The user also explicitly invalidated the first RED commit's tests ("je m'en fou du test... ils ne
sont donc pas valide"), which is why RED was rewritten in place rather than layered.

## Task report

| Task                            | Summary                                                                                                                                                                   | Validation                                | Result                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------ |
| Event refund policy             | `Event` gained `priceInCents`, `refundEnabled` (default `false`), `refundPercentage` (default `0`, validated 0–100)                                                       | `npm test -- Event.test.ts`               | PASS (5/5)                     |
| Ticket purchase facts + cancel  | `Ticket` gained `pricePaidInCents`/`feesInCents`/`rebateAmountInCents`/`rebateBeneficiary` (validated) and a simple `cancel(now)` transition; no refund fields on Ticket  | `npm test -- Ticket.test.ts`              | PASS (10/10)                   |
| Refund entity                   | New isolated `Refund` entity (id, ticketId, reason, amountInCents, rebateReclaimedAmountInCents, createdAt), validated                                                    | `npm test -- Refund.test.ts`              | PASS (3/3)                     |
| RefundIssuer                    | Loads ticket+event from a ticketId, computes refund per event policy, reclaims user-side rebate (clamped at 0), records organizer-side rebate without deducting, persists | `npm test -- RefundIssuer.test.ts`        | PASS (9/9)                     |
| OutboxDispatcher                | Processes pending `TicketCancelled` messages via `RefundIssuer`, marks processed on success, leaves unprocessed on failure (retryable), skips already-processed messages  | `npm test -- OutboxDispatcher.test.ts`    | PASS (4/4)                     |
| CancelTicketUseCase             | Cancels ticket, writes outbox message, triggers inline dispatch best-effort; cancellation succeeds even if refund issuance fails                                          | `npm test -- CancelTicketUseCase.test.ts` | PASS (7/7)                     |
| BuyTicketUseCase update         | Captures `event.priceInCents` as `pricePaidInCents`; accepts optional `feesInCents`/`rebateAmountInCents`/`rebateBeneficiary`                                             | `npm test -- BuyTicketUseCase.test.ts`    | PASS (10/10)                   |
| HTTP `POST /tickets/:id/cancel` | 200 with cancelled ticket + refund fields merged from `RefundRepository`; 404 unknown ticket; 409 already cancelled                                                       | `npm test -- ticketRouter.test.ts`        | PASS (13/13)                   |
| CLI `cancel-ticket` command     | Mirrors `buy-ticket` command pattern; not covered by automated tests (no CLI test harness exists in this repo for either command)                                         | Manual code review only                   | Not automated (documented gap) |

## Test specification

| #   | What is guaranteed                                                                                                                                                | Test file                                                | Test type               | Result |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------- | ------ |
| 1   | `Event` rejects negative price and out-of-range refund percentage                                                                                                 | `domain/entities/__tests__/Event.test.ts`                | unit                    | PASS   |
| 2   | `Ticket` validates purchase-time fields (price/fees/rebate consistency, rebate needs a beneficiary)                                                               | `domain/entities/__tests__/Ticket.test.ts`               | unit                    | PASS   |
| 3   | `Ticket.cancel()` transitions status/cancelledAt once, throws `TicketAlreadyCancelledError` on a second call                                                      | `domain/entities/__tests__/Ticket.test.ts`               | unit                    | PASS   |
| 4   | `Refund` rejects negative amounts                                                                                                                                 | `domain/entities/__tests__/Refund.test.ts`               | unit                    | PASS   |
| 5   | Refund amount = `pricePaidInCents * refundPercentage / 100`, rounded, `0` when `refundEnabled` is false                                                           | `domain/use-cases/__tests__/RefundIssuer.test.ts`        | unit                    | PASS   |
| 6   | A user-side rebate is deducted from the refund, clamped at 0; an organizer-side rebate is recorded as reclaimed but not deducted                                  | `domain/use-cases/__tests__/RefundIssuer.test.ts`        | unit                    | PASS   |
| 7   | `RefundIssuer` throws `TicketNotFoundError`/`EventNotFoundError` when data is missing                                                                             | `domain/use-cases/__tests__/RefundIssuer.test.ts`        | unit                    | PASS   |
| 8   | `OutboxDispatcher` issues a refund per pending `TicketCancelled` message and marks it processed                                                                   | `domain/use-cases/__tests__/OutboxDispatcher.test.ts`    | unit                    | PASS   |
| 9   | A failed refund issuance leaves its outbox message unprocessed (retryable); other messages are unaffected                                                         | `domain/use-cases/__tests__/OutboxDispatcher.test.ts`    | unit                    | PASS   |
| 10  | Cancelling a ticket persists the cancellation even if the outbox dispatch step fails                                                                              | `domain/use-cases/__tests__/CancelTicketUseCase.test.ts` | integration (in-memory) | PASS   |
| 11  | Cancelling a ticket that doesn't exist throws `TicketNotFoundError`; cancelling twice throws `TicketAlreadyCancelledError`                                        | `domain/use-cases/__tests__/CancelTicketUseCase.test.ts` | integration (in-memory) | PASS   |
| 12  | `BuyTicketUseCase` captures the event's price and optional fee/rebate details onto the new ticket                                                                 | `domain/use-cases/__tests__/BuyTicketUseCase.test.ts`    | integration (in-memory) | PASS   |
| 13  | `POST /tickets/:id/cancel` returns 200 with `refundedAmountInCents` reflecting the event's policy, 404 for an unknown ticket, 409 for an already-cancelled ticket | `adapters/primary/http/__tests__/ticketRouter.test.ts`   | integration (HTTP)      | PASS   |

## Coverage and known gaps

No coverage tool is installed in this repo (`@vitest/coverage-v8` is absent, `npm run
test:coverage` doesn't exist) — adding it wasn't part of the requested scope, so this report
relies on the test specification above rather than a line/branch coverage number. Every branch of
the new domain logic is exercised by name in the test specification (refund enabled/disabled,
rounding, user vs. organizer rebate, zero-clamping, dispatch success/failure, all four new
domain errors).

Known gaps, not covered by automated tests:

- The `cancel-ticket` CLI command (mirrors the untested `buy-ticket` CLI command already in the
  repo — no CLI test harness exists for either).
- True process-crash durability of the outbox (no transactional outbox across a real DB
  transaction; the in-memory `InMemoryOutboxRepository.save()` and `InMemoryTicketRepository.save()`
  calls in `CancelTicketUseCase` are sequential, not atomic). This is a deliberate simplification
  the user explicitly accepted for this theoretical repo.
- No real background worker/scheduler polls the outbox; `OutboxDispatcher.processPending()` is
  only ever triggered inline, synchronously, from `CancelTicketUseCase`.

## Merge evidence

Full RED → GREEN history is preserved as three commits on `main` (not squashed):

- `da6b3d9` — first RED (superseded design, later invalidated by the user)
- `80a49fa` — final RED, confirmed via `npm test` (6 suites failing to resolve new modules, 7
  assertion failures on new fields)
- `89398c4` — GREEN, confirmed via `npm test` (61/61 passing) and `npm run typecheck` (clean)

If these are ever squashed, this report is the authoritative record of what RED/GREEN proved.
