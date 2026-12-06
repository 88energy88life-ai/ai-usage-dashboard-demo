/**
 * Fictional dashboard snapshot for the public demo.
 * Dates are relative to the moment the page opens so reset labels stay current.
 * Nothing here is a real subscription, invoice, or usage reading.
 */

function atNoon(dayOffset) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  return date;
}

function dateOnly(dayOffset) {
  const date = atNoon(dayOffset);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

const SAMPLE_NOTE = '公開デモ用の架空データです。実際の契約・請求ではありません。';

export function createSampleDashboard() {
  return {
    services: [
      {
        id: 1,
        name: 'Sample AI Service A',
        plan: 'Demo Plan Alpha',
        category: 'ai',
        amount: 42,
        currency: 'USD',
        billing_cycle: 'monthly',
        next_billing_date: dateOnly(18),
        next_billing_amount: 42,
        payment_method: 'サンプルカード ···· 0000',
        note: SAMPLE_NOTE,
        active: true,
        metrics: [
          {
            id: 11,
            label: 'Sample A · Fast',
            usage_percent: 27,
            reset_cycle: 'weekly',
            reset_date: dateOnly(6),
            note: '架空の週次枠です。',
            updated_at: hoursFromNow(-2)
          },
          {
            id: 12,
            label: 'Sample A · Session',
            usage_percent: 73,
            reset_cycle: 'rolling',
            reset_date: dateOnly(0),
            note: `架空の短時間枠です。 reset_at:${hoursFromNow(4)}`,
            updated_at: hoursFromNow(-1)
          }
        ]
      },
      {
        id: 2,
        name: 'Sample AI Service B',
        plan: 'Demo Plan Beta',
        category: 'development',
        amount: 777,
        currency: 'JPY',
        billing_cycle: 'monthly',
        next_billing_date: dateOnly(9),
        next_billing_amount: 777,
        payment_method: 'サンプルウォレット',
        note: SAMPLE_NOTE,
        active: true,
        metrics: [
          {
            id: 21,
            label: 'Sample B · Builder',
            usage_percent: 86,
            reset_cycle: 'monthly',
            reset_date: dateOnly(2),
            note: '架空の月次枠です。残りが少ない状態の見本です。',
            updated_at: hoursFromNow(-5)
          },
          {
            id: 22,
            label: 'Sample B · Background',
            usage_percent: 19,
            reset_cycle: 'weekly',
            reset_date: dateOnly(9),
            note: '架空の週次枠です。',
            updated_at: hoursFromNow(-5)
          }
        ]
      },
      {
        id: 3,
        name: 'Sample AI Service C',
        plan: 'Demo Plan Gamma',
        category: 'design',
        amount: 120,
        currency: 'USD',
        billing_cycle: 'yearly',
        next_billing_date: dateOnly(140),
        next_billing_amount: 120,
        payment_method: 'サンプル請求書',
        note: SAMPLE_NOTE,
        active: true,
        metrics: [
          {
            id: 31,
            label: 'Sample C · Credits',
            usage_percent: 44,
            reset_cycle: 'monthly',
            reset_date: dateOnly(14),
            note: '架空のクレジット枠です。',
            updated_at: hoursFromNow(-8)
          }
        ]
      },
      {
        id: 4,
        name: 'Sample Music Bench',
        plan: 'Demo Plan Delta',
        category: 'music',
        amount: 3.33,
        currency: 'USD',
        billing_cycle: 'weekly',
        next_billing_date: dateOnly(4),
        next_billing_amount: 3.33,
        payment_method: 'サンプル前払い',
        note: SAMPLE_NOTE,
        active: true,
        metrics: [
          {
            id: 41,
            label: 'Sample D · Clips',
            usage_percent: 8,
            reset_cycle: 'weekly',
            reset_date: dateOnly(1),
            note: '架空の週次枠です。リセットが近い状態の見本です。',
            updated_at: hoursFromNow(-3)
          },
          {
            id: 42,
            label: 'Sample D · Short',
            usage_percent: 52,
            reset_cycle: 'rolling',
            reset_date: dateOnly(-1),
            note: `架空の期限切れ枠です。残量は不明と表示します。 reset_at:${hoursFromNow(-3)}`,
            updated_at: hoursFromNow(-6)
          }
        ]
      }
    ],
    providers: [
      {
        key: 'sample-connector-a',
        label: 'Sample connector A',
        service_names: ['Sample AI Service A'],
        status: 'live-api',
        note: '模擬ステータスです。このページは外部のアカウントに接続しません。',
        last_synced_at: hoursFromNow(-2)
      },
      {
        key: 'sample-connector-b',
        label: 'Sample connector B',
        service_names: ['Sample AI Service B'],
        status: 'browser-auto',
        note: '模擬ステータスです。ブラウザログインや自動取得は行いません。',
        last_synced_at: hoursFromNow(-5)
      },
      {
        key: 'sample-connector-c',
        label: 'Sample connector C',
        service_names: ['Sample AI Service C', 'Sample Music Bench'],
        status: 'manual-fallback',
        note: '模擬ステータスです。手入力の見本として表示しています。',
        last_synced_at: hoursFromNow(-8)
      }
    ]
  };
}
