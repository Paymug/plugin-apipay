# ApiPay for Paymug

Take Vietnamese bank transfers, confirmed by [ApiPay](https://apipay.vn). Buyers see it as
"Bank transfer": your bank details, an amount and a reference, plus a QR code if you add an API key.

## Set up

In Settings > Payments, enter the bank, account number and account holder. If ApiPay gave the bank
a virtual account (VA) number, enter that one. A note and renewal reminder days are optional.

## Environment variables

All optional to sell. Without the webhook secret, use **Mark as paid** in Orders after the money arrives.

| Variable | Needed for |
| --- | --- |
| `APIPAY_SANDBOX_WEBHOOK_SECRET`, `APIPAY_LIVE_WEBHOOK_SECRET` | Confirming payments automatically |
| `APIPAY_SANDBOX_ACCESS_KEY`, `APIPAY_LIVE_ACCESS_KEY` | QR code and the webhook test |
| `APIPAY_SANDBOX_SECRET_KEY`, `APIPAY_LIVE_SECRET_KEY` | QR code and the webhook test |

## Add it to your store

Add `apipay` to `plugins` in `paymug.config.json`, then redeploy. Either shape works:

```json
{ "plugins": ["apipay"] }
```

```json
{ "plugins": { "apipay": "1.0.0" } }
```

The first takes the version your Paymug names, the second exactly that version. The build downloads
it from the `v<version>` tag of this repository.

## Webhook address

Copy it from Settings > Payments. It looks like:

- Live: `https://<your store>/api/webhooks/plugins/apipay/<userId>/live`
- Test: `https://<your store>/sandbox/api/webhooks/plugins/apipay/<userId>/sandbox`

In my.apipay.vn, connect the bank account, add the webhook with the `transaction.in` event, and
copy its signing secret into the variable above. An order is marked paid when the reference
matches and the amount covers the total.

The webhook test in sandbox needs sandbox API keys (they start with `ak_test_`).

## Limits

- VND only, whole amounts. A product priced in another currency needs a VND price through currency conversion.
- No QR code above 300,000,000 VND.
- Subscriptions: nothing is charged automatically. Paymug emails a pay link before each period ends. No free trials.
- No refunds from Paymug: send the money back by hand.

## Work on it

1. In your Paymug folder: `git clone https://github.com/Paymug/plugin-apipay extensions/plugin-apipay`.
2. A folder with `.git` is used as it is and never replaced by the build.
3. Add `apipay` to `paymug.config.json`.
4. Run `npm test` from the Paymug folder. It runs the tests here too.

The tests need Paymug's plugin kit, so they do not run from this repository alone.

The code may import only `@paymug/plugin-sdk`, `node:crypto` and its own files.

## Licence

Apache 2.0, see [LICENSE](LICENSE).
