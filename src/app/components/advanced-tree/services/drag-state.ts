import { Injectable, signal, WritableSignal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AdvancedTreeDragStateService {
  readonly draggedChildId: WritableSignal<string | number | null> = signal(null);
  readonly draggedParentId: WritableSignal<string | number | null> = signal(null);

  clear() {
    this.draggedChildId.set(null);
    this.draggedParentId.set(null);
  }
}