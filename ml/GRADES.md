# KisanPool tomato grades

The model grades **ripeness and visible condition** from a photo. It does not
judge size, taste or variety.

| Dataset class | Grade | Meaning |
|---|---|---|
| red (ripe) | A | Ready to sell at full price |
| green (unripe) | B | Sellable, but not ready yet |
| overripe | B | Sells soon and cheaper |
| rotten | Reject | Not sellable |
| not_tomato (our own class) | no grade | Wrong photo |

Rule: if the model's confidence is below 0.6, it returns no grade and asks for a
better photo.