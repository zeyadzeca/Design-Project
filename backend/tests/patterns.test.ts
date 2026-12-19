import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET ||= 'test-secret';
process.env.DB_SERVER ||= 'x'; process.env.DB_DATABASE ||= 'x';

import { jwtTokenManager, JwtTokenManager } from '../src/modules/auth/services/JwtTokenManager(SingletonDesignPattern)';
import { database } from '../src/database/DatabaseManager(SingletonDesignPattern)';
import { reservationProxy } from '../src/modules/eligibility/services/EligibilityProxy(ProxyDesignPattern)';
import { eligibilityService } from '../src/modules/eligibility/services/eligibility.service';
import { resourceService } from '../src/modules/resources/services/resource.service';
import { reservationService } from '../src/modules/reservations/services/reservation.service';
import { buildResourceTree } from '../src/modules/resources/services/ResourceTree(CompositeDesignPattern)';
import { ResourceBuilder } from '../src/modules/resources/services/ResourceBuilder(BuilderDesignPattern)';
import { getReservationStrategy } from '../src/modules/reservations/services/ReservationStrategy(StrategyDesignPattern)';
import { stateFor, assertReservationTransition } from '../src/modules/reservations/services/ReservationState(StateDesignPattern)';
import { createApprovalChain, createLaboratoryApprovalChain } from '../src/modules/approvals/services/ApprovalHandler(ChainOfResponsibilityDesignPattern)';
import { eventBus } from '../src/modules/notifications/services/NotificationObserver(ObserverDesignPattern)';
import { getCalendarAdapter, listCalendarProviders } from '../src/modules/calendar/adapters';
import { getApprovalWorkflowFactory } from '../src/modules/approvals/services/ApprovalWorkflowFactory(AbstractFactoryDesignPattern)';
import { buildNotificationSender } from '../src/modules/notifications/services/NotificationDecorator(DecoratorDesignPattern)';
import { reservationFacade } from '../src/modules/reservations/services/ReservationFacade(FacadeDesignPattern)';
import { commandInvoker, CancelReservationCommand } from '../src/modules/reservations/services/ReservationCommand(CommandDesignPattern)';
import { reservationMediator } from '../src/modules/reservations/services/ReservationMediator(MediatorDesignPattern)';
import { notificationService } from '../src/shared/services/notification.service';
import { ReservationMemento, ReservationMementoCaretaker } from '../src/modules/reservations/services/ReservationMemento(MementoDesignPattern)';

const user: any = { userId: 7, email: 's@x.edu', isActive: true, roles: ['STUDENT'], permissions: [] };
const future = (h: number) => new Date(Date.now() + h * 3600_000);

test('Singleton: one JwtTokenManager; tokens verify, tamper and expiry are rejected', () => {
  assert.equal(JwtTokenManager.getInstance(), jwtTokenManager);
  const t = jwtTokenManager.sign({ userId: 1, email: 'a@b', roles: ['ADMIN'], permissions: [] });
  assert.equal(jwtTokenManager.verify(t).userId, 1);
  assert.throws(() => jwtTokenManager.verify(t + 'x'));
  const expired = jwt.sign({ userId: 1 }, process.env.JWT_SECRET!, { expiresIn: -10 });
  assert.throws(() => jwtTokenManager.verify(expired), /expired/);
});

test('Singleton: DatabaseManager is a shared instance', async () => {
  const mod = await import('../src/database/DatabaseManager(SingletonDesignPattern)');
  assert.equal(mod.database, database);
});

test('Proxy: blocks inactive users, past dates and ineligible users before reaching the service', async () => {
  const input: any = { resourceId: 1, startDateTime: future(2), endDateTime: future(3), attendeeCount: 1 };
  await assert.rejects(reservationProxy.create({ ...user, isActive: false }, input), /inactive/);
  await assert.rejects(reservationProxy.create(user, { ...input, startDateTime: new Date(Date.now() - 1000) }), /past/);
  const orig = eligibilityService.checkEligibility;
  let created = false;
  (eligibilityService as any).checkEligibility = async () => ({ eligible: false, reasons: ['training'], requiresApproval: false });
  (reservationService as any).createConfirmed = async () => { created = true; };
  const r: any = await reservationProxy.create(user, input);
  assert.equal(r.blocked, true); assert.equal(created, false);
  (eligibilityService as any).checkEligibility = orig;
});

test('Composite: builds Building→Room→Equipment tree and flattens it', () => {
  const mk = (id: number, p: number | null, t: string): any => ({ ResourceID: id, ParentResourceID: p, ResourceType: t });
  const [root] = buildResourceTree([mk(1, null, 'BUILDING'), mk(2, 1, 'ROOM'), mk(3, 2, 'EQUIPMENT')]);
  assert.equal(root.children[0].children[0].resource.ResourceID, 3);
  assert.deepEqual(root.flatten().map((r) => r.ResourceID).sort(), [1, 2, 3]);
});

test('Builder: validates required fields and capacity', () => {
  assert.throws(() => new ResourceBuilder().build(), /type/i);
  const r = new ResourceBuilder().setType('ROOM').setCode('R1').setName('Room 1').setCapacity(20).build();
  assert.equal(r.capacity, 20);
  assert.throws(() => new ResourceBuilder().setType('ROOM').setCode('R').setName('N').setCapacity(0).build(), /Capacity/);
});

test('Strategy: room capacity, equipment location capacity, buildings not reservable', () => {
  const room: any = { Capacity: 10 };
  assert.throws(() => getReservationStrategy('ROOM').validate({ resource: room, attendeeCount: 11 }), /capacity/);
  getReservationStrategy('ROOM').validate({ resource: room, attendeeCount: 10 });
  assert.throws(() => getReservationStrategy('EQUIPMENT').validate({ resource: {} as any, parentResource: room, attendeeCount: 11 }), /capacity/);
  assert.throws(() => getReservationStrategy('BUILDING').validate({} as any), /Buildings/);
});

test('State: valid and invalid transitions', () => {
  assert.equal(assertReservationTransition('PENDING_APPROVAL', 'APPROVED').status, 'APPROVED');
  assert.throws(() => assertReservationTransition('REJECTED', 'APPROVED'), /cannot transition/);
  assert.throws(() => assertReservationTransition('PENDING_APPROVAL', 'CHECKED_IN'));
  assert.equal(stateFor('APPROVED').canModify, true);
  assert.equal(stateFor('CANCELLED').canModify, false);
});

const step = (o: any = {}) => ({ ApprovalStepID: 1, ApprovalRequestID: 1, StepOrder: 1, Status: 'PENDING', RequestStatus: 'PENDING', RequiredRoleName: 'FACULTY', AssignedApproverID: null, ReservationID: 1, RequesterID: 7, ...o });
const fac: any = { userId: 9, roles: ['FACULTY'], permissions: [], isActive: true, email: 'f' };

test('Chain of Responsibility: sequence, role, self-approval and lab safety note', async () => {
  const chain = createApprovalChain();
  await chain.validate({ step: step(), approver: fac, previousStepsApproved: true });
  await assert.rejects(chain.validate({ step: step(), approver: fac, previousStepsApproved: false }), /Previous/);
  await assert.rejects(chain.validate({ step: step(), approver: { ...fac, roles: ['STUDENT'] }, previousStepsApproved: true }), /role/);
  await assert.rejects(chain.validate({ step: step(), approver: { ...fac, userId: 7 }, previousStepsApproved: true }), /own/);
  await assert.rejects(chain.validate({ step: step({ Status: 'APPROVED' }), approver: fac, previousStepsApproved: true }), /already/);
  const lab = createLaboratoryApprovalChain();
  const staff = { ...fac, roles: ['STAFF'] };
  await assert.rejects(lab.validate({ step: step({ RequiredRoleName: 'STAFF' }), approver: staff, previousStepsApproved: true, comments: 'ok' }), /safety/);
  await lab.validate({ step: step({ RequiredRoleName: 'STAFF' }), approver: staff, previousStepsApproved: true, comments: 'Equipment inspected' });
});

test('Observer: subscribers receive events; unsubscribe works', async () => {
  const got: any[] = []; const l = (p: unknown) => { got.push(p); };
  eventBus.on('t.evt', l); await eventBus.emit('t.evt', 1); eventBus.off('t.evt', l); await eventBus.emit('t.evt', 2);
  assert.deepEqual(got, [1]);
});

test('Adapter: iCal/Google/Outlook round-trip the same internal events', () => {
  const ev = [{ title: 'Lab A', start: new Date('2027-01-05T10:00:00Z'), end: new Date('2027-01-05T11:00:00Z'), description: 'd', location: 'B1' }];
  assert.deepEqual(listCalendarProviders().map((p) => p.provider).sort(), ['GOOGLE', 'ICAL', 'OUTLOOK']);
  for (const p of ['ICAL', 'GOOGLE', 'OUTLOOK']) {
    const a = getCalendarAdapter(p);
    const out = a.importEvents(a.exportEvents(ev));
    assert.equal(out[0].title, 'Lab A'); assert.equal(out[0].start.toISOString(), ev[0].start.toISOString());
  }
  assert.throws(() => getCalendarAdapter('nope'), /not supported/);
});

test('Abstract Factory: lab resources get lab planner+chain, others standard family', () => {
  const lab = getApprovalWorkflowFactory({ ResourceName: 'Chemistry Lab 2' });
  const std = getApprovalWorkflowFactory({ ResourceName: 'Lecture Hall' });
  assert.equal(lab.name, 'LABORATORY'); assert.equal(std.name, 'STANDARD');
  assert.deepEqual(std.createStepPlanner().plan(['STUDENT']).map((s) => s.roleName), ['FACULTY', 'ADMIN']);
  assert.deepEqual(lab.createStepPlanner().plan(['STUDENT']).map((s) => s.roleName), ['FACULTY', 'STAFF', 'ADMIN']);
  assert.deepEqual(std.createStepPlanner().plan(['ADMIN']), []);
});

test('Decorator: channels stack on top of the in-app notification', async () => {
  const calls: string[] = [];
  (database as any).query = async (_q: string, p: any) => { calls.push(p.channel); return [{ NotificationID: 5 }]; };
  const id = await buildNotificationSender(['EMAIL', 'SMS']).send({ userId: 1, notificationType: 'X', title: 't', message: 'm' });
  assert.equal(id, 5); assert.deepEqual(calls, ['IN_APP', 'EMAIL', 'SMS']);
});

test('Memento: captured state is immutable and restorable; caretaker is LIFO', () => {
  const s = { startDateTime: future(1), endDateTime: future(2), purpose: 'a', attendeeCount: 3 };
  const c = new ReservationMementoCaretaker();
  c.save(ReservationMemento.capture(1, s)); s.attendeeCount = 99;
  c.save(ReservationMemento.capture(1, { ...s, attendeeCount: 4 }));
  assert.equal(c.pop(1)!.getState().attendeeCount, 4);
  assert.equal(c.pop(1)!.getState().attendeeCount, 3);
  assert.equal(c.pop(1), undefined);
});

test('Command + Facade: cancel goes through the invoker, logs success and failure', async () => {
  const seen: any[] = [];
  (reservationService as any).cancel = async (id: number, reason: string) => { seen.push([id, reason]); if (id === 0) throw new Error('boom'); return { ok: id }; };
  assert.deepEqual(await reservationFacade.cancel(5, 'why', user), { ok: 5 });
  await assert.rejects(commandInvoker.run(new CancelReservationCommand(0, null, user), 7), /boom/);
  const tail = commandInvoker.log.slice(-2);
  assert.deepEqual(tail.map((l) => [l.name, l.ok]), [['CANCEL', true], ['CANCEL', false]]);
  assert.deepEqual(seen[0], [5, 'why']);
});

test('Mediator: approval decision notifies requester; slot-freed events reach waitlist observers', async () => {
  const sent: any[] = [];
  (notificationService as any).create = async (n: any) => { sent.push(n); };
  await reservationMediator.notify({ type: 'approval.decided', decision: 'REJECTED', userId: 7, reservationId: 3, message: 'No' });
  assert.equal(sent[0].notificationType, 'RESERVATION_REJECTED');
  let freed: any; eventBus.on('reservation.cancelled', (p) => { freed = p; });
  await reservationMediator.notify({ type: 'reservation.cancelled', reservation: { ReservationID: 3 } });
  assert.equal(freed.ReservationID, 3);
});
