# ReachInbox Email Scheduler - Engineering Documentation

This documentation suite details the architectural design, queue specifications, distributed rate limiting, search infrastructure, and verification protocols for the ReachInbox Full-Stack Email Job Scheduler.

---

## Table of Contents

1. [**01 - System Architecture & Tech Stack**](file:///d:/Internship/outbox-assignment/docs/01-SYSTEM-ARCHITECTURE.md)
   * High-level architectural data flow
   * Technology stack selection and rationale
   * Project directory layout (decoupled frontend and backend architecture)
   * Environment variable specification

2. [**02 - Queue & Scheduler Design (BullMQ)**](file:///d:/Internship/outbox-assignment/docs/02-QUEUE-AND-SCHEDULER.md)
   * Non-cron scheduling constraints and compliance
   * BullMQ delayed job mechanics via Redis Sorted Sets (`ZSET`)
   * Lead delay staggering algorithm and producer implementation
   * Worker concurrency, delivery lifecycle, and idempotency guarantees
   * Server crash recovery and persistence guarantees

3. [**03 - Rate Limiting & Slack Integration**](file:///d:/Internship/outbox-assignment/docs/03-RATE-LIMITING-AND-SLACK.md)
   * Distributed hourly rate limiting using Redis atomic counters
   * Non-destructive job rescheduling into subsequent hourly windows
   * Slack OAuth 2.0 authorization flow and token persistence
   * Automated Slack alert dispatching on rate-limit breach

4. [**04 - Elasticsearch Indexing & Search**](file:///d:/Internship/outbox-assignment/docs/04-ELASTICSEARCH-SEARCH.md)
   * Index mapping schema (`emails_index`)
   * Document lifecycle and transactional synchronization
   * Multi-field full-text search API design

5. [**05 - Frontend Dashboard & UI Specification**](file:///d:/Internship/outbox-assignment/docs/05-FRONTEND-SPEC.md)
   * Component hierarchy and state management
   * Google OAuth authentication integration
   * Lead CSV parser, validator, and configuration modal
   * Tabular interfaces for scheduled and sent dispatches
   * Embedded BullMQ administrative queue monitoring

6. [**06 - Implementation Roadmap & Verification Guide**](file:///d:/Internship/outbox-assignment/docs/06-ROADMAP-AND-VERIFICATION.md)
   * Phased execution plan
   * Automated testing strategy (Unit, Component, Integration, and E2E with Playwright)
   * Formal system resilience protocols (persistence, rate limiting, search)
   * Assessment demonstration video script and submission criteria

7. [**07 - Engineering Enhancements & Hardening**](file:///d:/Internship/outbox-assignment/docs/07-ENGINEERING-ENHANCEMENTS.md)
   * Comprehensive catalogue of architectural enhancements beyond baseline requirements
   * Detailed rationale, edge-case mitigation, and evaluator impact for each enhancement
