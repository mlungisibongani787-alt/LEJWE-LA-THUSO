const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
initializeApp();
const auth = getAuth();
const db = getFirestore();
const ALLOWED = new Set(['social.publish', 'social.delete']);
function requireMaster(request) {
  if (!request.auth || request.auth.token.masterAdmin !== true) {
    throw new HttpsError('permission-denied', 'Master Admin access is required.');
  }
}
function cleanPermissions(value) {
  if (!Array.isArray(value)) throw new HttpsError('invalid-argument', 'Choose valid user permissions.');
  return [...new Set(value.filter(item => ALLOWED.has(item)))];
}
exports.createManagedUser = onCall(async (request) => {
  requireMaster(request);
  const { displayName, email, password, role } = request.data || {};
  const permissions = cleanPermissions(request.data?.permissions);
  if (typeof displayName !== 'string' || displayName.trim().length < 2 || displayName.length > 80) throw new HttpsError('invalid-argument', 'Enter the user full name.');
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpsError('invalid-argument', 'Enter a valid email address.');
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) throw new HttpsError('invalid-argument', 'Password must be at least 10 characters.');
  if (!['editor', 'admin'].includes(role)) throw new HttpsError('invalid-argument', 'Choose a valid account role.');
  try {
    const user = await auth.createUser({ email: email.trim(), password, displayName: displayName.trim(), emailVerified: false, disabled: false });
    const claims = { admin: role === 'admin', masterAdmin: false, permissions };
    await auth.setCustomUserClaims(user.uid, claims);
    await db.collection('managedUsers').doc(user.uid).set({ uid: user.uid, email: user.email, displayName: user.displayName, role, permissions, disabled: false, createdAt: FieldValue.serverTimestamp(), createdBy: request.auth.uid });
    return { uid: user.uid, email: user.email };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('already-exists', error.message || 'Could not create this account.');
  }
});
exports.updateManagedUser = onCall(async (request) => {
  requireMaster(request);
  const { uid, disabled } = request.data || {};
  const permissions = cleanPermissions(request.data?.permissions);
  if (typeof uid !== 'string' || !uid) throw new HttpsError('invalid-argument', 'A user account is required.');
  const user = await auth.getUser(uid);
  if (user.customClaims?.masterAdmin === true) throw new HttpsError('failed-precondition', 'A Master Admin account cannot be changed here.');
  const role = user.customClaims?.admin === true ? 'admin' : 'editor';
  await auth.setCustomUserClaims(uid, { admin: role === 'admin', masterAdmin: false, permissions });
  await auth.updateUser(uid, { disabled: disabled === true });
  await db.collection('managedUsers').doc(uid).set({ uid, email: user.email || '', displayName: user.displayName || '', role, permissions, disabled: disabled === true, updatedAt: FieldValue.serverTimestamp(), updatedBy: request.auth.uid }, { merge: true });
  return { uid, disabled: disabled === true, permissions };
});
exports.listManagedUsers = onCall(async (request) => {
  requireMaster(request);
  const snap = await db.collection('managedUsers').orderBy('createdAt', 'desc').get();
  return { users: snap.docs.map(doc => ({ id: doc.id, ...doc.data(), createdAt: null })) };
});
