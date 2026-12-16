# AmountCraft

When a user enters a price, AmountCraft reads the localized text, keeps calculations in minor units such as cents, and formats the total for display. It has no runtime dependencies.

## Quick start: add shipping to a price

```sh
npm install amountcraft
```

```js
import { Money } from "amountcraft";

const subtotal = Money.fromInput("$19.99", { locale: "en-US" });
const shipping = Money.fromCents(160);
const total = subtotal.add(shipping);

console.log(total.toCents()); // 2159
console.log(total.format({ locale: "en-US", currency: "USD" })); // $21.59
```

## Choose your entry point

### Node.js: ESM or CommonJS

The package manifest declares Node.js `>=22.0.0`. The support policy covers only branches in Active LTS or Maintenance LTS, starting with the oldest branch still in LTS that meets the declared minimum. Check the [official Node.js release schedule](https://nodejs.org/en/about/previous-releases#release-schedule) when choosing a version.

Choose either ESM or CommonJS for your application. Both load compiled JavaScript from `amountcraft`. The quick start uses ESM (`import`). For a CommonJS application, use `require`:

```js
const { Money } = require("amountcraft");

console.log(Money.fromCents(100).format()); // $1.00
```

TypeScript resolves declarations from the same package entry: `dist/types/index.d.mts` for ESM and `dist/types/index.d.ts` for CommonJS.

### Browser: classic script

The minified UMD bundle, `dist/index.min.js`, supports CommonJS and AMD. In a page without either loader, a classic script exposes the `AmountCraft` global. No other scripts need to load first.

```html
<output id="total"></output>
<script src="https://unpkg.com/amountcraft@1.0.0/dist/index.min.js"></script>
<script>
  const { Money } = AmountCraft;
  document.getElementById("total").textContent = Money.fromCents(2159).format();
</script>
```

The page displays `$21.59`.

### Bun and TypeScript-aware tools

Use `amountcraft/source` to load the original TypeScript with Bun or a tool that transpiles TypeScript dependencies. For ordinary Node.js use `amountcraft`, which loads compiled JavaScript.

```ts
import { Money } from "amountcraft/source";

console.log(Money.fromInput(2.08).toCents()); // 208
```

## API and limits

Import `Money`, `parseMoneyInput`, `formatMoney`, `NumberFormatter`, and the `MoneyFormatOptions` type from `amountcraft`.

### Read an amount from a field

`Money.fromInput(value: unknown, options?: { locale?: Intl.LocalesArgument; decimalPlaces?: number }): Money`

A form field can be `undefined` or `null` before it has a value. `Money.fromInput` treats both as zero so you can pass the field value directly without supplying a fallback.

Strings go through `parseMoneyInput` with the same options. Finite numbers are interpreted in major units, like `Money.fromDecimal`, at a default scale of `2`. Use `Money.fromCents` when you already have minor units.

`Money.fromInput` throws an error for numeric `Infinity` and `-Infinity`. For `NaN` and values that are neither strings nor numbers, it returns zero minor units without coercion. The result does not distinguish an input treated as zero from a valid zero.

`parseMoneyInput(value: string, options?: { locale?: Intl.LocalesArgument; decimalPlaces?: number }): Money`

This standalone function uses the locale's separators and digits from `Intl.NumberFormat` along with heuristics for grouping and decimal separators. It defaults to locale `"en"` and a scale of `2` decimal places. Currency symbols do not set the currency. The parser can interpret the comma in `"1,23"` as a decimal separator even with the default locale. Text that cannot be converted, such as `"--1"`, returns zero minor units. Invalid locale settings can still raise `Intl.NumberFormat` errors when parsing text. Validate separately if your application needs to reject invalid or ambiguous input.

### Calculate in minor units with `Money`

`Money` stores minor units as a JavaScript `number`. It carries neither a currency nor a scale, so use compatible amounts in arithmetic and supply the same `decimalPlaces` when parsing, converting, and formatting. JavaScript number precision limits still apply, including when scaling decimals or working beyond the safe-integer range.

Arithmetic with `Money` is immutable. On a successful call, `add`, `subtract`, `multiply`, and `divide` each return a new `Money` without changing the original amount.

| Method                                                            | Behavior                                                                                                                                               |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Money.fromCents(cents: number): Money`                           | Creates an amount from minor units. Truncates any fractional part toward zero.                                                                         |
| `Money.fromDecimal(value: number, decimalPlaces?: number): Money` | Multiplies a major-unit value by `10 ** decimalPlaces` and applies `Math.round`. The default scale is `2`.                                             |
| `toCents(): number`                                               | Returns the stored minor units, whatever scale you chose.                                                                                              |
| `toDecimal(decimalPlaces?: number): number`                       | Divides the stored value by `10 ** decimalPlaces`. The default scale is `2`.                                                                           |
| `add(other: Money): Money`                                        | Returns a new amount with the sum of the minor units.                                                                                                  |
| `subtract(other: Money): Money`                                   | Returns a new amount with the other amount's minor units subtracted.                                                                                   |
| `multiply(multiplier: number): Money`                             | Returns a new amount after multiplying the minor units and applying `Math.round`.                                                                      |
| `divide(divider: number): Money`                                  | Returns a new amount after dividing the minor units and applying `Math.round`. Throws `Error` for a zero divider without changing the original amount. |

### Format an amount for display

`money.format(options?: MoneyFormatOptions): string`

Returns the instance's formatted text without changing the amount. It uses the same options, defaults, and `Intl.NumberFormat` error behavior as `formatMoney`.

`formatMoney(value: Money | number, options?: MoneyFormatOptions): string`

Use the standalone function to format a `Money` or a plain number with `Intl.NumberFormat`. A plain number already represents major units. For `Money`, `decimalPlaces` tells the formatter how to read the stored minor units. Both forms format the numeric value directly, including values expressed in exponential notation. Non-finite amounts and negative zero display as positive zero. Invalid options can throw, such as `digits: -1`, which raises a `RangeError`.

| `MoneyFormatOptions` field                  | Default      | Purpose                                                                                                                                       |
| ------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `locale?: Intl.LocalesArgument`             | `"en"`       | Selects locale conventions for display.                                                                                                       |
| `currency?: string`                         | `"USD"`      | Selects the currency for display. It does not convert amounts or choose a scale.                                                              |
| `digits?: number`                           | `2`          | Sets both the minimum and maximum displayed fraction digits.                                                                                  |
| `decimalPlaces?: number`                    | `2`          | Sets the scale for converting a `Money` value to major units. It does not apply to plain numbers.                                             |
| `style?: Intl.NumberFormatOptions["style"]` | `"currency"` | Selects the display style, such as `"decimal"` or `"percent"`. For `"unit"` or other additional `Intl` options, use `NumberFormatter.format`. |

For a zero-decimal yen amount, set the scale to `0` on both the parse and format calls. Set `digits` separately to control what appears on screen:

```js
import { Money } from "amountcraft";

const options = { locale: "ja-JP", decimalPlaces: 0 };
const amount = Money.fromInput("￥200,000", options);

console.log(amount.toCents()); // 200000
console.log(amount.format({ ...options, currency: "JPY", digits: 0 })); // 200,000 yen in ja-JP
```

### Clean and format a number with `NumberFormatter`

Use `NumberFormatter` for simple ASCII input or when you need more `Intl.NumberFormat` options. For locale-aware money input, use `Money.fromInput` or `parseMoneyInput`.

| Member                                                                                               | Behavior                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NumberFormatter.create(value?: number \| string, shiftDecimal?: boolean): NumberFormatter`          | Creates a formatter and sets its initial value. Defaults to `0` and `false`.                                                                                                                                                                             |
| `value: number`                                                                                      | Read-only getter for the current numeric value.                                                                                                                                                                                                          |
| `set(newValue: number \| string, shiftDecimal?: boolean): this`                                      | Replaces the stored value and returns the formatter. Keeps ASCII digits, periods, and minus signs from the input's string form. Set `shiftDecimal` to `true` to remove periods as well. If the cleaned text cannot be converted to a number, stores `0`. |
| `format(digits?: number, options?: Intl.NumberFormatOptions, locale?: Intl.LocalesArgument): string` | Returns formatted text without changing the stored value. Defaults to `"en"`, USD currency style, and `2` fraction digits. `options` can override the `Intl` defaults supplied by the method.                                                            |
| `fromDecimalPlaces(decimalPlaces: number): this`                                                     | Divides the current value by `10 ** (decimalPlaces - currentPlaces)`, rounds with `toFixed(decimalPlaces)`, and stores the resulting number.                                                                                                             |
| `toDecimalPlaces(decimalPlaces: number): this`                                                       | Multiplies the current value by `10 ** (currentPlaces - decimalPlaces)`, rounds with `toFixed(decimalPlaces)`, and stores the resulting number.                                                                                                          |
| `getDecimalPlaces(): number`                                                                         | Returns the count after the decimal point in the current number's string form. Returns `0` for integers or when there is no decimal point.                                                                                                               |
| `shiftDecimalPlaces(): this`                                                                         | Calls `toDecimalPlaces(0)` to shift the stored value to an integer and returns the formatter.                                                                                                                                                            |

Both scaling methods get `currentPlaces` from `getDecimalPlaces()`, mutate the formatter, and return it for chaining. Use `format` for display-only changes. Invalid locales or formatting options can raise `Intl.NumberFormat` errors.

```js
import { NumberFormatter } from "amountcraft";

const formatter = NumberFormatter.create("1,234.56", true);
console.log(formatter.value); // 123456
```

## Develop

1. Fork the [AmountCraft repository on GitHub](https://github.com/Masquerade-Circus/amountcraft) and clone your fork.
2. Update the code, tests, or documentation for your change.
3. With Node.js, npm, and Bun available, install the development dependencies, build, and run the tests from the repository root:

   ```sh
   npm ci
   bun run build
   bun run test
   ```

4. Open a pull request against AmountCraft. Describe what changed and how you checked it.

## License and origin

AmountCraft is licensed under Apache-2.0. See [LICENSE](LICENSE).

This code was extracted from the Money module (`valyrian.js/money`) from [Valyrian.js](https://github.com/Masquerade-Circus/valyrian.js) so other frameworks and tools can reuse its input parsing, minor-unit arithmetic, and formatting without the framework.
