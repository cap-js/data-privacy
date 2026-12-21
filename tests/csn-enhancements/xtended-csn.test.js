const cds = require("@sap/cds");
const path = require("path");

cds.test().in(path.join(__dirname, "../bookshop-app"));

describe("xtended csn", () => {
  let log = cds.test.log();
  let model;

  beforeAll(async () => {
    model = await cds.load(
      [
        "../csn-enhancements/scenarios/base.cds",
        "@cap-js/data-privacy/srv/DPIInformation",
        "@cap-js/data-privacy/srv/TableHeaderBlocking"
      ],
      { flavor: "xtended" }
    );
  });

  test("Loading model with flavour xtended work", async () => {
    expect(model.meta["sap.ilm.enhanced"]).toEqual(true);
    expect(model.definitions["sap.ilm.RetentionService"]).toBeTruthy();
    expect(model.definitions["sap.dpp.InformationService"]).toBeTruthy();
    expect(log.output).not.toContain("Error");
  });

  test("@Common.SemanticKey entries are propagated to composed entities as backlink columns", async () => {
    // Orders has @Common.SemanticKey: [OrderNo]; its composition OrderItems must get
    // backlink_Items_OrderNo so users can identify which parent record an item belongs to.
    // Regression: the ref form ({ref:[...]}) of SemanticKey entries previously caused a
    // crash via undefined.split() — this confirms both forms survive model load.
    const orderItems = model.definitions["sap.ilm.RetentionService.OrderItems"];
    expect(orderItems).toBeTruthy();
    expect(orderItems.elements["backlink_Items_OrderNo"]).toBeTruthy();
  });
});
