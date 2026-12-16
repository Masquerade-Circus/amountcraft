import { describe, expect, test as it } from "bun:test";
import { Money, NumberFormatter, formatMoney, parseMoneyInput, type MoneyFormatOptions } from "amountcraft";

describe("AmountCraft", () => {
  it("rejects division by zero without changing the amount", () => {
    const amount = Money.fromCents(1000);

    expect(() => amount.divide(0)).toThrow(Error);
    expect(amount.toCents()).toEqual(1000);
  });

  it("returns zero minor units for malformed money input", () => {
    expect(parseMoneyInput("--1").toCents()).toEqual(0);
    expect(Money.fromInput("--1").toCents()).toEqual(0);
  });

  it.each([
    { label: "positive infinity", value: Infinity },
    { label: "negative infinity", value: -Infinity }
  ])("Money.fromInput rejects $label", ({ value }) => {
    expect(() => Money.fromInput(value)).toThrow();
  });

  const unsetField: { amount?: string } = {};
  it.each([
    { label: "an unset field (undefined)", value: unsetField.amount },
    { label: "null", value: null },
    { label: "NaN", value: NaN },
    { label: "a boolean", value: true },
    { label: "a bigint", value: 42n },
    { label: "a symbol", value: Symbol("42") },
    { label: "a function", value: () => 42 }
  ])("Money.fromInput returns zero minor units for $label", ({ value }) => {
    expect(Money.fromInput(value).toCents()).toEqual(0);
  });

  it("Money.fromInput returns zero minor units without coercing an object", () => {
    let coercions = 0;
    const input = {
      [Symbol.toPrimitive]() {
        coercions += 1;
        return "19.99";
      }
    };

    expect(Money.fromInput(input).toCents()).toEqual(0);
    expect(coercions).toEqual(0);
  });

  it("Money.format preserves the error for invalid display digits without changing the amount", () => {
    const amount = Money.fromCents(1999);

    expect(() => amount.format({ digits: -1 })).toThrow(RangeError);
    expect(amount.toCents()).toEqual(1999);
  });

  it("Money.fromInput interprets finite numbers as major units at the default scale", () => {
    expect(Money.fromInput(19.99).toCents()).toEqual(1999);
  });

  it("Money.fromInput applies the existing rounding at an explicit scale for finite numbers", () => {
    expect(Money.fromInput(-1.0625, { decimalPlaces: 3 }).toCents()).toEqual(-1062);
  });

  it("Money convenience methods calculate the shipping example through the public API", () => {
    const subtotal = Money.fromInput("$19.99", { locale: "en-US" });
    const shipping = Money.fromCents(160);
    const total = subtotal.add(shipping);

    expect(total.toCents()).toEqual(2159);
    expect(total.format({ locale: "en-US", currency: "USD" })).toEqual("$21.59");
    expect(total.format()).toEqual("$21.59");
  });

  it("supports cent-based arithmetic", () => {
    const subtotal = Money.fromCents(1299);
    const tax = Money.fromDecimal(2.08);
    const total = subtotal.add(tax);

    expect(total.toCents()).toEqual(1507);
    expect(total.toDecimal()).toEqual(15.07);
    expect(total.subtract(Money.fromCents(507)).toCents()).toEqual(1000);
  });

  it("multiplies and divides amounts in minor units", () => {
    const amount = Money.fromCents(1000);

    expect(amount.multiply(1.5).toCents()).toEqual(1500);
    expect(amount.divide(4).toCents()).toEqual(250);
  });

  it("parses and formats money input", () => {
    const amount = parseMoneyInput("$1,234.56", { locale: "en-US" });
    expect(amount.toCents()).toEqual(123456);

    const options: MoneyFormatOptions = {
      currency: "USD",
      locale: "en-US",
      digits: 2,
    };
    expect(formatMoney(amount, options)).toEqual("$1,234.56");
  });

  it("parses common international money input", () => {
    expect(parseMoneyInput("$1,234.56", { locale: "en-US" }).toCents()).toEqual(123456);
    expect(parseMoneyInput("1.234,56 €", { locale: "de-DE" }).toCents()).toEqual(123456);
    expect(parseMoneyInput("$1,234.56", { locale: "es-MX" }).toCents()).toEqual(123456);
    expect(parseMoneyInput("1\u00a0234,56 €", { locale: "fr-FR" }).toCents()).toEqual(123456);
    expect(parseMoneyInput("1\u202f234,56 €", { locale: "fr-FR" }).toCents()).toEqual(123456);
  });

  it("parses signed localized money input", () => {
    expect(parseMoneyInput("−1.234,56 €", { locale: "de-DE" }).toCents()).toEqual(-123456);
  });

  it("parses localized numerals and locale-specific grouping separators", () => {
    const arabicInput = "١٬٢٣٤٫٥٦ ج.م.‏";
    const arabicOptions = { locale: "ar-EG" };
    expect(parseMoneyInput(arabicInput, arabicOptions).toCents()).toEqual(123456);
    expect(Money.fromInput(arabicInput, arabicOptions).toCents()).toEqual(123456);
    expect(parseMoneyInput("CHF 1’234.56", { locale: "de-CH" }).toCents()).toEqual(123456);
    expect(parseMoneyInput("₹१२,३४५.६७", { locale: "hi-IN" }).toCents()).toEqual(1234567);
  });

  it("treats a lone comma as decimal separator when grouping is invalid", () => {
    expect(parseMoneyInput("1,23").toCents()).toEqual(123);
  });

  it("keeps valid thousands grouping without decimals", () => {
    expect(parseMoneyInput("1,234", { locale: "en-US" }).toCents()).toEqual(123400);
  });

  it("keeps valid hi-IN grouping without decimals", () => {
    expect(parseMoneyInput("₹१२,३४,५६७", { locale: "hi-IN" }).toCents()).toEqual(123456700);
    expect(parseMoneyInput("12,34,567", { locale: "hi-IN" }).toCents()).toEqual(123456700);
  });

  it("falls back to the last common separator as decimal when locale separators do not match", () => {
    expect(parseMoneyInput("1.234,56", { locale: "en-US" }).toCents()).toEqual(123456);
  });

  it("keeps cents scale independent from display digits", () => {
    const amount = Money.fromCents(123456);
    const options = { currency: "USD", locale: "en-US", digits: 0 };

    expect(formatMoney(amount, options)).toEqual("$1,235");
    expect(amount.format(options)).toEqual("$1,235");
    expect(amount.toCents()).toEqual(123456);

    const smallAmount = Money.fromCents(1);
    expect(formatMoney(smallAmount, { locale: "en-US", style: "decimal", decimalPlaces: 8, digits: 2 })).toEqual(
      "0.00"
    );
    expect(smallAmount.toCents()).toEqual(1);
  });

  it("preserves a minor unit at scale 8 when formatting with eight digits", () => {
    const amount = Money.fromCents(1);
    const options: MoneyFormatOptions = { locale: "en-US", style: "decimal", decimalPlaces: 8, digits: 8 };

    expect(amount.toDecimal(8)).toEqual(1e-8);
    expect(formatMoney(amount, options)).toEqual("0.00000001");
    expect(amount.format(options)).toEqual("0.00000001");
    expect(amount.toCents()).toEqual(1);
  });

  it.each([
    { label: "a small negative number", value: -1e-8, digits: 8, expected: "-0.00000001" },
    { label: "a large number", value: 1e21, digits: 0, expected: "1,000,000,000,000,000,000,000" }
  ])("preserves the magnitude of $label in exponential notation", ({ value, digits, expected }) => {
    expect(formatMoney(value, { locale: "en-US", style: "decimal", digits })).toEqual(expected);
  });

  it("keeps the zero display for non-finite amounts and negative zero", () => {
    const options: MoneyFormatOptions = { locale: "en-US", style: "decimal" };
    const cases = [
      { label: "NaN", value: NaN },
      { label: "positive infinity", value: Infinity },
      { label: "negative infinity", value: -Infinity },
      { label: "negative zero", value: -0 },
      { label: "positive zero", value: 0 },
      { label: "Money with infinite minor units", value: Money.fromCents(Infinity) }
    ];

    for (const { label, value } of cases) {
      expect(formatMoney(value, options), label).toEqual("0.00");
    }

    expect(Money.fromCents(Infinity).format(options), "Money with infinite minor units").toEqual("0.00");
    expect(Money.fromCents(-0).format(options), "Money with negative zero minor units").toEqual("0.00");
  });

  it("uses an explicit zero-decimal scale for JPY amounts", () => {
    const input = "￥200,000";
    const parseOptions = { locale: "ja-JP", decimalPlaces: 0 };
    const formatOptions = { ...parseOptions, currency: "JPY", digits: 0 };
    const amount = parseMoneyInput(input, parseOptions);
    expect(amount.toCents()).toEqual(200000);
    expect(Money.fromInput(input, parseOptions).toCents()).toEqual(200000);

    const expected = new Intl.NumberFormat("ja-JP", {
      style: "currency",
      currency: "JPY",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(200000);
    expect(formatMoney(amount, formatOptions)).toEqual(expected);
    expect(amount.format(formatOptions)).toEqual(expected);
  });

  it("formats with NumberFormatter defaults", () => {
    const formatter = NumberFormatter.create(1234.56);

    expect(formatter.format()).toEqual("$1,234.56");
  });

  it("cleans input with NumberFormatter decimal shifting enabled", () => {
    const shifted = NumberFormatter.create("1,234.56", true);

    expect(shifted.value).toEqual(123456);
  });
});
