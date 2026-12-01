const cds = require("@sap/cds");
cds._dpi = { buildMessages: [] };
cds._dpi.log = function log(module, options) {
  return cds.log(module, options);
};
const { exposeCompositionsWithRewrites } = require("../../lib/csn-enhancements/shared/compositionsRewrite");
const { assignInformationAnnotations } = require("../../lib/csn-enhancements/information/enhanceAnnotations");

describe("@Common.SemanticKey CSN forms", () => {
  const makeModel = (semanticKeyAnnotation) => ({
    definitions: {
      Orders: {
        kind: "entity",
        "@PersonalData.EntitySemantics": "Other",
        "@PersonalData.DataSubjectRole": "Customer",
        "@Common.SemanticKey": semanticKeyAnnotation,
        elements: {
          ID: { key: true, type: "cds.UUID" },
          OrderNo: { type: "cds.String", "@title": "Order Number" },
          Items: {
            type: "cds.Composition",
            target: "OrderItems",
            cardinality: { max: "*" },
            on: [{ ref: ["Items", "parent_ID"] }, "=", { ref: ["ID"] }]
          }
        }
      },
      OrderItems: {
        kind: "entity",
        elements: {
          parent_ID: { type: "cds.UUID" },
          amount: { type: "cds.Integer" }
        }
      }
    }
  });

  const opts = {
    dsFields: {},
    redirectForParent: false,
    entities: {},
    dppServiceName: "TestService",
    assignInformationAnnotations: false,
    rmCompsToTransactionalRecords: false
  };

  test("enum form {=: 'field'} does not crash (baseline)", () => {
    const model = makeModel([{ "=": "OrderNo" }]);
    expect(() =>
      exposeCompositionsWithRewrites("Orders", model.definitions.Orders, model, { ...opts, entities: {} })
    ).not.toThrow();
  });

  test("ref form {ref: ['field']} does not crash (regression for imported services)", () => {
    const model = makeModel([{ ref: ["OrderNo"] }]);
    expect(() =>
      exposeCompositionsWithRewrites("Orders", model.definitions.Orders, model, { ...opts, entities: {} })
    ).not.toThrow();
  });

  test("ref form produces the same semantic key column as enum form", () => {
    const enumModel = makeModel([{ "=": "OrderNo" }]);
    const refModel = makeModel([{ ref: ["OrderNo"] }]);

    const enumResult = exposeCompositionsWithRewrites(
      "Orders", enumModel.definitions.Orders, enumModel, { ...opts, entities: {} }
    );
    const refResult = exposeCompositionsWithRewrites(
      "Orders", refModel.definitions.Orders, refModel, { ...opts, entities: {} }
    );

    const enumColumns = enumResult["TestService.OrderItems"]?.query?.SELECT?.columns;
    const refColumns = refResult["TestService.OrderItems"]?.query?.SELECT?.columns;
    expect(enumColumns).toBeTruthy();
    expect(refColumns).toBeTruthy();

    // Both forms should produce the backlink_Items_OrderNo semantic key column
    const hasSemanticKeyCol = (cols) =>
      cols.some((c) => c.as === "backlink_Items_OrderNo");
    expect(hasSemanticKeyCol(enumColumns)).toBe(true);
    expect(hasSemanticKeyCol(refColumns)).toBe(true);
  });
});

describe("@Common.SemanticKey in enhanceAnnotations LineItem generation", () => {
  const makeEntity = (semanticKeyAnnotation) => ({
    "@PersonalData.EntitySemantics": "DataSubject",
    "@PersonalData.DataSubjectRole": "Customer",
    "@Common.SemanticKey": semanticKeyAnnotation,
    elements: {
      ID: { key: true, type: "cds.UUID" },
      name: { type: "cds.String", "@PersonalData.IsPotentiallyPersonal": true },
      address_street: { type: "cds.String" }
    }
  });

  test("single-segment ref {ref: ['name']} produces LineItem for 'name'", () => {
    const entity = makeEntity([{ ref: ["name"] }]);
    const result = assignInformationAnnotations(entity);
    const lineItem = result["@UI.LineItem"];
    expect(lineItem).toBeTruthy();
    expect(lineItem.some((item) => item?.Value?.["="] === "name")).toBe(true);
  });

  test("multi-segment ref {ref: ['address', 'street']} produces LineItem for 'address.street', not 'address'", () => {
    const entity = makeEntity([{ ref: ["address", "street"] }]);
    const result = assignInformationAnnotations(entity);
    const lineItem = result["@UI.LineItem"];
    expect(lineItem).toBeTruthy();
    expect(lineItem.some((item) => item?.Value?.["="] === "address.street")).toBe(true);
    expect(lineItem.some((item) => item?.Value?.["="] === "address")).toBe(false);
  });
});
