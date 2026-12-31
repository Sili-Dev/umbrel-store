# Moving pages

**Why:** scans arrive with pages swapped, or a page ends up in the wrong part. Until now parts could only be cut, joined or have pages left out; the order was fixed.

**What the owner can do**
- Drag a page thumbnail to a new place, in its own part or another part of the same PDF. A line shows where it lands. On touch, press and hold first, so scrolling keeps working. Escape cancels.
- In the large view, "Move earlier" and "Move later" do the same without dragging. At the edge of a part the page crosses into the neighbouring part.
- The large view steps through pages in the new order.

**Rules**
- A page keeps its number from the scan, and stays left out if it was.
- A part that loses its last page disappears.
- The order is saved like any other edit and is the order of the exported PDF, also for a "Single part" file.
- Not included: moving between PDFs, reordering a score (only its first page is shown).

**Approaches:** (1) own pointer-event dragging plus buttons: chosen, no new dependency, works for mouse and touch. (2) A drag-and-drop library: a dependency for one interaction. (3) Arrow buttons only: tedious in long scans. Moving within a part only was also offered; the owner chose moving across parts.
