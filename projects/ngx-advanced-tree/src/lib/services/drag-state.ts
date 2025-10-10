import { Injectable, signal, WritableSignal } from '@angular/core';
import { NgxAdvancedTree, TreeNode } from '../ngx-advanced-tree';

@Injectable({ providedIn: 'root' })
export class NgxAdvancedTreeDragStateService {
  readonly draggedChild: WritableSignal<TreeNode | null> = signal(null);
  readonly draggedPath: WritableSignal<string> = signal("");
  readonly draggedParent: WritableSignal<TreeNode | null> = signal(null);
  readonly draggedRoot: WritableSignal<NgxAdvancedTree | null> = signal(null);

  clear() {
    this.draggedChild.set(null);
    this.draggedParent.set(null);
    this.draggedRoot.set(null);
    this.draggedPath.set("");
  }
}