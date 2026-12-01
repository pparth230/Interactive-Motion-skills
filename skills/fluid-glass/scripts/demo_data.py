"""Built-in Fintech Glass Card Kit for fluid-glass (--demo)."""

SCHEDULED_CARD = {
    "label": "Scheduled Payments",
    "action": True,
    "value": "$12,480",
    "sublabel": "Creative Cloud",
    "rightValue": "08",
    "rightSublabel": "Aug",
    "orbital": True,
    "bottomLabel": "Cloud Storage",
    "bottomValue": "$8,940",
    "bottomRightLabel": "Sep",
    "bottomRightValue": "21",
    "palette": "fintech",
    "fluid": "silk",
    "numerals": "dot",
}

TREASURY_CARD = {
    "label": "Treasury Yield",
    "badge": "+4.85% APY",
    "value": "$184,620",
    "sublabel": "Auto-Sweep Vault",
    "rightValue": "+18%",
    "rightSublabel": "YTD",
    "sparkline": [112, 118, 115, 129, 138, 146, 161, 173, 185],
    "rows": [
        {"label": "US T-Bills", "value": "68%"},
        {"label": "Instant Liquidity", "value": "32%"},
    ],
    "bottomLabel": "Next Dividend",
    "bottomValue": "+$1,420",
    "bottomRightLabel": "Aug",
    "bottomRightValue": "31",
    "palette": "cypher",
    "fluid": "wave",
    "numerals": "dot",
}

SPEND_CARD = {
    "label": "Corporate Spend",
    "badge": "•• 4829",
    "value": "$42,300",
    "sublabel": "Monthly Burn",
    "rightValue": "68%",
    "rightSublabel": "Used",
    "meter": 0.68,
    "meterLabel": "Cycle utilization",
    "rows": [
        {"label": "Cloud GPU", "value": "$24,900"},
        {"label": "AI Inference", "value": "$17,400"},
    ],
    "bottomLabel": "Available",
    "bottomValue": "$19,700",
    "bottomRightLabel": "Oct",
    "bottomRightValue": "01",
    "palette": "aurum",
    "fluid": "ferro",
    "numerals": "dot",
}

FINTECH_KIT = [SCHEDULED_CARD, TREASURY_CARD, SPEND_CARD]
HERO_CARD = SCHEDULED_CARD
