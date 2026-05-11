const db = require('../db/queries');

class BudgetCalculator {
  computeBudget(record) {
    const qty2030 = record.qty_2030 || 0;
    const qty2035 = record.qty_2035 || 0;
    const qty2047 = record.qty_2047 || 0;

    if (qty2030 === 0 && qty2035 === 0 && qty2047 === 0) {
      return {
        total: 0,
        estimated_budget_2030: 0,
        estimated_budget_2035: 0,
        estimated_budget_2047: 0
      };
    }

    const unitCost = this.getUnitCostForItem(record.item);
    if (!unitCost) {
      return {
        total: 0,
        estimated_budget_2030: 0,
        estimated_budget_2035: 0,
        estimated_budget_2047: 0
      };
    }

    const avgCost = (unitCost.unit_cost_min + unitCost.unit_cost_max) / 2;

    return {
      estimated_budget_2030: qty2030 * avgCost,
      estimated_budget_2035: qty2035 * avgCost,
      estimated_budget_2047: qty2047 * avgCost,
      total: (qty2030 + qty2035 + qty2047) * avgCost
    };
  }

  getUnitCostForItem(itemName) {
    if (!itemName) return null;
    
    const normalized = itemName.toLowerCase().trim();
    const allCosts = db.getAllUnitCosts();
    
    return allCosts.find(cost => 
      cost.item_hi && cost.item_hi.toLowerCase().includes(itemName.toLowerCase()) ||
      cost.item_key && normalized.includes(cost.item_key)
    ) || null;
  }
}

module.exports = BudgetCalculator;
