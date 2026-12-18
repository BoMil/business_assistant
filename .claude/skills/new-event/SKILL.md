---
description: Adds a MassTransit integration event published by one backend service and consumed by another
argument-hint: <PublisherService> <EventName> <ConsumerService>
---

Add event: $ARGUMENTS

A new event type is a cross-cutting change: confirm with the user that an event (not an existing one, not a direct call)
is wanted before starting. Worked example to copy: `TenantNotificationRequested` (Business → Identity).

1. **Contract** — `apps/backend/shared/Shared.Queues/IntegrationEvents/<EventName>.cs`: a positional `record`, ids and plain
   values only (no entities), `Guid TenantId` first. Shared enums go in `Shared.Queues/Enums/`.
2. **Publish** — in the publisher's command handler, after `SaveChangesAsync`, through `IPublishEndpoint`, wrapped in
   try/catch that logs a warning and swallows the exception (a broker outage must not fail the command).
   No outbox, no saga.
3. **Consume** — `<Consumer>.Infrastructure/Messaging/<EventName>Consumer.cs`: `IConsumer<EventName>` that only maps the
   message to a MediatR command and calls `ISender.Send`. Logic lives in that command's handler
   (`<Consumer>.Application/UseCases/<CommandName>/`). Register with `x.AddConsumer<...>()` in `<Consumer>.Infrastructure/DependencyInjection.cs`.
4. **Tests** — publisher: unit test that `Publish` is called and that a throwing publish still succeeds; integration test
   asserting `ITestHarness.Published.Any<EventName>()`. Consumer side: unit test of the command handler.
5. Update the "Cross-service communication" section of `.claude/rules/backend.md` (which events exist, who publishes/consumes).
6. Build both services, run tests, report.
