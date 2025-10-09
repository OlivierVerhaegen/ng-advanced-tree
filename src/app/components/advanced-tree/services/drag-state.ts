import { Injectable, signal, WritableSignal } from '@angular/core';
import { AdvancedTree, TreeNode } from '../advanced-tree';

@Injectable({ providedIn: 'root' })
export class AdvancedTreeDragStateService {
  readonly draggedChild: WritableSignal<TreeNode | null> = signal(null);
  readonly draggedPath: WritableSignal<string> = signal("");
  readonly draggedParent: WritableSignal<TreeNode | null> = signal(null);
  readonly draggedRoot: WritableSignal<AdvancedTree | null> = signal(null);

  clear() {
    this.draggedChild.set(null);
    this.draggedParent.set(null);
    this.draggedRoot.set(null);
    this.draggedPath.set("");
  }
}