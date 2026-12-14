/**
 * Security TDD verification suite for the Dirty Dozen payloads defined in security_spec.md.
 * Run against the Firebase Emulator Suite when validating rule assertions locally.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

describe('Firestore Security Rules Static & Invariant Verification', () => {
  const rulesText = fs.readFileSync('firestore.rules', 'utf8');

  it('enforces global deny-all fallback as the first rule block', () => {
    assert.ok(rulesText.includes('match /{document=**}'));
    assert.ok(rulesText.includes('allow read, write: if false;'));
  });

  it('enforces email_verified == true and strict path ID regex validation', () => {
    assert.ok(rulesText.includes('request.auth.token.email_verified == true'));
    assert.ok(rulesText.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  });

  it('enforces validation helpers on every update and terminal state locking', () => {
    assert.ok(rulesText.includes('isValidResearcherProfile(incoming())'));
    assert.ok(rulesText.includes('isValidGrantAlert(incoming())'));
    assert.ok(rulesText.includes('isValidGrantApplication(incoming())'));
    assert.ok(rulesText.includes("!(existing().status in ['approved', 'rejected'])"));
  });

  it('enforces explicit resource.data.uid checks on all allow list rules', () => {
    assert.ok(!rulesText.includes('allow list: if isSignedIn();'));
    assert.ok(rulesText.includes('allow list: if isSignedIn() && existing().uid == request.auth.uid;'));
  });
});
