"""Built-in 3-card demo kit for fluid-glass (--demo)."""

CARD_ONE = {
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
    "palette": "teal",
    "fluid": "silk",
    "numerals": "dot",
}

CARD_TWO = {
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
    "palette": "sapphire",
    "fluid": "wave",
    "numerals": "dot",
}

CARD_THREE = {
    "label": "Compute Cluster",
    "badge": "US-East",
    "value": "42,300",
    "sublabel": "Active vCPUs",
    "rightValue": "68%",
    "rightSublabel": "Load",
    "meter": 0.68,
    "meterLabel": "Node utilization",
    "rows": [
        {"label": "GPU Training", "value": "24,900"},
        {"label": "Edge Inference", "value": "17,400"},
    ],
    "bottomLabel": "Available",
    "bottomValue": "19,700",
    "bottomRightLabel": "SLA",
    "bottomRightValue": "99.9%",
    "palette": "bronze",
    "fluid": "ferro",
    "numerals": "dot",
}

DEMO_KIT = [CARD_ONE, CARD_TWO, CARD_THREE]
HERO_CARD = CARD_ONE
