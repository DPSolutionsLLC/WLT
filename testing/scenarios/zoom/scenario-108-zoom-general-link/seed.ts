import {
  createMember,
  createTestUser,
  createZoomInvitee,
  createZoomJoinLink,
  ensureTestWard,
  seedNotificationTriggers,
  seedZoomGeneralLink,
  seedZoomGeneralLinkShare,
} from "../../../infrastructure/seedUtils.ts";

// THE WARD'S GENERAL ZOOM LINK, EVENT INVITES AND PRINT-QUALITY QR CODES (ITER-071 + ITER-067,
// migration 109).
//
// Two versions of the general link: an EARLIER one (replaced yesterday) and the CURRENT one. Twelve
// shares, newest first:
//   * 10 people, assorted send buttons, on the current link
//   * "Primary Program" — an event, Showed QR code · Downloaded QR · Copied message
//   * one with nobody named, CORRECTED earlier by counselor 1
//   * the oldest — Ruth Calder — sent on the EARLIER link ("Earlier link" chip)
// so the first page shows ten and Show more reveals the last two. Rose Tanner is on the roster with
// a phone and an email for the Text it step. Grace Holt holds a personal pool link, for the personal
// Show QR code step.
const DAY = 24 * 60 * 60 * 1000;

const PEOPLE: readonly { name: string; methods: ("text" | "share" | "email" | "qr" | "download" | "copy")[] }[] = [
  { name: "Ivy Bellamy", methods: ["text"] },
  { name: "Noah Chen", methods: ["share"] },
  { name: "Ella Dorsey", methods: ["email"] },
  { name: "Liam Foster", methods: ["qr"] },
  { name: "Maya Grant", methods: ["text", "qr"] },
  { name: "Owen Hale", methods: ["text"] },
  { name: "Ava Irwin", methods: ["share", "email"] },
  { name: "Leo Jensen", methods: ["qr", "download"] },
];

export async function seed(): Promise<void> {
  await ensureTestWard({ name: "Harness Test Ward" });
  await seedNotificationTriggers();

  const bishop = await createTestUser({
    handle: "bishop",
    role: "bishop",
    org: "bishopric",
    firstName: "Mark",
    lastName: "Andersen",
  });
  const counselor1 = await createTestUser({
    handle: "counselor1",
    role: "counselor",
    org: "bishopric",
    counselorPosition: 1,
    firstName: "Dana",
    lastName: "Whitmore",
  });
  const counselor2 = await createTestUser({
    handle: "counselor2",
    role: "counselor",
    org: "bishopric",
    counselorPosition: 2,
    firstName: "Owen",
    lastName: "Pryce",
  });
  await createTestUser({ handle: "clerk", role: "ward_secretary", firstName: "Sarah", lastName: "Brooks" });
  await createTestUser({ handle: "execsec", role: "executive_secretary", firstName: "Paul", lastName: "Nguyen" });

  await createMember({
    firstName: "Rose",
    lastName: "Tanner",
    phone: "555-301-2244",
    email: "rose.tanner@example.org",
  });

  const graceLink = await createZoomJoinLink({
    placeholderName: "Guest 01",
    placeholderEmail: "guest01@harness.wardleadershiptools.test",
    joinUrl: "https://us06web.zoom.us/w/scenario108?tk=guest01",
    createdBy: counselor1.id,
  });
  await createZoomInvitee({ displayName: "Grace Holt", assignedBy: counselor1.id, joinLinkId: graceLink });

  const now = Date.now();
  const earlier = await seedZoomGeneralLink({
    label: "scenario108-earlier",
    joinUrl: "https://us06web.zoom.us/webinar/register/WN_scenario108_earlier",
    createdBy: bishop.id,
    createdAt: new Date(now - 30 * DAY).toISOString(),
    replacedAt: new Date(now - DAY).toISOString(),
    replacedBy: counselor1.id,
  });
  const current = await seedZoomGeneralLink({
    label: "scenario108-current",
    joinUrl: "https://us06web.zoom.us/webinar/register/WN_scenario108",
    createdBy: counselor1.id,
    createdAt: new Date(now - DAY).toISOString(),
  });

  await seedZoomGeneralLinkShare({
    label: "scenario108-older",
    generalLinkId: earlier,
    sharedBy: bishop.id,
    sharedAt: new Date(now - 20 * DAY).toISOString(),
    displayName: "Ruth Calder",
    methods: ["text"],
  });
  await seedZoomGeneralLinkShare({
    label: "scenario108-corrected",
    generalLinkId: current,
    sharedBy: counselor2.id,
    sharedAt: new Date(now - 12 * 60 * 60 * 1000).toISOString(),
    displayName: "Hannah Price",
    methods: ["qr"],
    correctedBy: counselor1.id,
    correctedAt: new Date(now - 11 * 60 * 60 * 1000).toISOString(),
  });
  await seedZoomGeneralLinkShare({
    label: "scenario108-nobody",
    generalLinkId: current,
    sharedBy: bishop.id,
    sharedAt: new Date(now - 10 * 60 * 60 * 1000).toISOString(),
    methods: ["qr"],
  });
  await seedZoomGeneralLinkShare({
    label: "scenario108-event",
    generalLinkId: current,
    sharedBy: counselor1.id,
    sharedAt: new Date(now - 9 * 60 * 60 * 1000).toISOString(),
    eventName: "Primary Program",
    methods: ["qr", "download", "copy"],
  });

  for (const [index, person] of PEOPLE.entries()) {
    await seedZoomGeneralLinkShare({
      label: `scenario108-person-${index}`,
      generalLinkId: current,
      sharedBy: index % 2 === 0 ? bishop.id : counselor1.id,
      sharedAt: new Date(now - (8 - index) * 60 * 60 * 1000).toISOString(),
      displayName: person.name,
      methods: person.methods,
    });
  }
}
