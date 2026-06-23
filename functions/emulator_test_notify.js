// Emulator test script: create a test user and update a product to trigger low-stock
// Usage: Start Firebase emulators (firestore, auth, functions), then run:
//   node functions/emulator_test_notify.js

const admin = require('firebase-admin');

// Defaults for local emulator hosts — override via env if needed
process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || 'localhost:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || 'localhost:9099';
process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'demo-project';

admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT });

const firestore = admin.firestore();
const auth = admin.auth();

async function ensureUser(uid, email) {
  try {
    const user = await auth.getUser(uid);
    console.log('User exists:', user.uid, user.email);
    return user;
  } catch (err) {
    const user = await auth.createUser({ uid, email, emailVerified: true, displayName: 'Test User' });
    console.log('Created user:', user.uid, user.email);
    return user;
  }
}

async function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const uid = 'test-notify-user';
  const email = 'testuser@example.test';
  const productId = 'test-product-lowstock';

  await ensureUser(uid, email);

  const productRef = firestore.collection('products').doc(productId);

  const initial = {
    name: 'Test Low Stock Product',
    productId: 'TP-001',
    quantity: 10,
    threshold: 5,
    vendorEmail: 'vendor@example.test',
    vendorName: 'Vendor Inc',
    warehouse: 'Main',
    createdBy: uid,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  await productRef.set(initial);
  console.log('Created product', productId, 'with quantity', initial.quantity);

  // small pause to ensure emulator processes the write
  await delay(1000);

  const newQty = 3; // below threshold
  await productRef.update({
    quantity: newQty,
    lastUpdatedBy: uid,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  console.log('Updated product', productId, 'to quantity', newQty);
  console.log('Check functions emulator logs and your test SMTP inbox (e.g., Mailtrap).');
}

main().then(() => process.exit(0)).catch((err) => { console.error(err); process.exit(1); });
