import { Component, Input, Output, EventEmitter, TemplateRef, ContentChild, OnInit, ChangeDetectionStrategy, signal, WritableSignal, computed, input, output, inject } from '@angular/core';
import { NgTemplateOutlet, CommonModule } from '@angular/common';

import { AdvancedTreeDragStateService } from './services/drag-state';


export interface TreeNode {
  id: string | number;
  label: string;
  children?: TreeNode[];
  metadata?: Record<string, unknown>;
  icon?: string;
  openIcon?: string;
  closedIcon?: string;
  forceShowIcon?: boolean;
  tooltip?: string;
}

export interface DropEvent {
  draggedNode: TreeNode;
  dropTargetNode: TreeNode | null;
  newParentNode: TreeNode | null;
  position: number;
  fromExternal: boolean;
}

type DropIndicatorPosition = {
  parentId: string | number;
  childId: string | number;
  position: 'above' | 'below';
} | null;

@Component({
  selector: 'advanced-tree',
  imports: [NgTemplateOutlet, CommonModule],
  templateUrl: './advanced-tree.html',
  styleUrl: './advanced-tree.scss',
  //changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'role': 'tree'
  }
})
export class AdvancedTree implements OnInit {
  protected readonly dragState = inject(AdvancedTreeDragStateService);

  readonly nodes = input<TreeNode[]>([]);
  readonly allowInternalDragDrop = input(true);
  readonly allowExternalDragDrop = input(true);
  readonly allowChildrenReorder = input(true);
  readonly allowDropIntoOwnParent = input(false);
  readonly allowDropIntoSelfOrDescendant = input(false);
  readonly allowDuplicateIds = input(false);
  readonly parentId = input<string | number | null>(null);

  readonly expandChange = output<{ node: TreeNode, expanded: boolean }>();
  readonly drop = output<DropEvent>();
  readonly childrenReorder = output<{ parent: TreeNode, from: number, to: number }>();
  readonly dropNotAllowed = output<{ reason: string, draggedNode: TreeNode | null, targetNode: TreeNode | null }>();

  @ContentChild('icon', { read: TemplateRef }) iconTemplate?: TemplateRef<unknown>;
  @ContentChild('right', { read: TemplateRef }) rightTemplate?: TemplateRef<unknown>;

  readonly highlightedDropTargetId = signal<string | number | null>(null);
  readonly dropIndicatorPosition: WritableSignal<DropIndicatorPosition> = signal<DropIndicatorPosition>(null);

  private readonly openState = signal<Record<string | number, boolean>>({});

  ngOnInit() {
    this.nodes().forEach(node => this.initOpenState(node));
    if (!this.allowDuplicateIds()) {
      const ids = new Set<string | number>();
      const duplicates: (string | number)[] = [];
      const check = (n: TreeNode) => {
        if (ids.has(n.id)) duplicates.push(n.id);
        ids.add(n.id);
        n.children?.forEach(check);
      };
      this.nodes().forEach(check);
      if (duplicates.length) {
        // eslint-disable-next-line no-console
        console.warn('Duplicate node ids found in tree:', duplicates);
      }
    }
  }

  private initOpenState(node: TreeNode) {
    const state = this.openState();
    if (!(node.id in state)) {
      this.openState.update(s => ({ ...s, [node.id]: false }));
    }
    node.children?.forEach(child => this.initOpenState(child));
  }

  isOpen(node: TreeNode): boolean {
    return this.openState()[node.id] ?? false;
  }

  toggleNode(node: TreeNode) {
    this.openState.update(s => ({ ...s, [node.id]: !this.isOpen(node) }));
    this.expandChange.emit({ node, expanded: this.isOpen(node) });
  }

  // --- Drag and Drop logic ---

  onDragStart(event: DragEvent, node: TreeNode, parentId: string | number | null = null) {
    event.stopPropagation();
    if (this.allowInternalDragDrop()) {
      event.dataTransfer?.setData('application/x-advanced-tree-node', JSON.stringify(node));
      event.dataTransfer!.effectAllowed = 'move';
      (AdvancedTree as unknown as { externalDragData: unknown }).externalDragData = { node, source: this };
      // Set draggedChildId and draggedParentId for root or any node
      this.dragState.draggedChildId.set(node.id);
      this.dragState.draggedParentId.set(parentId);
    }
  }

  onDragOver(event: DragEvent, node: TreeNode | null) {
    event.preventDefault();
    event.stopPropagation();
    if (this.allowInternalDragDrop() || this.allowExternalDragDrop()) {
      event.dataTransfer!.dropEffect = 'move';
    }
    if (node) {
      this.highlightedDropTargetId.set(node.id);
    }
  }

  onDragLeave(event: DragEvent, node: TreeNode | null) {
    event.preventDefault();
    event.stopPropagation();
    if (node) this.highlightedDropTargetId.set(null);
  }

  onDrop(event: DragEvent, targetNode: TreeNode | null) {
    event.preventDefault();
    event.stopPropagation();
    this.highlightedDropTargetId.set(null);
    this.dragState.clear();
    let draggedNode: TreeNode | null = null;
    let fromExternal = false;
    if (event.dataTransfer?.types.includes('application/x-advanced-tree-node')) {
      try {
        draggedNode = JSON.parse(event.dataTransfer.getData('application/x-advanced-tree-node'));
      } catch {}
      fromExternal = (AdvancedTree as any).externalDragData?.source !== this;
    }
    if (draggedNode) {
      // Prevent dropping into self or descendant if not allowed
      if (!this.allowDropIntoSelfOrDescendant() && targetNode && this.isDescendantOrSelf(draggedNode, targetNode)) {
        this.dropNotAllowed.emit({ reason: 'descendant', draggedNode, targetNode });
        return;
      }
      this.drop.emit({
        draggedNode,
        dropTargetNode: targetNode,
        newParentNode: targetNode,
        position: 0,
        fromExternal
      });
    }
    (AdvancedTree as any).externalDragData = null;
  }

  onChildDragStart(event: DragEvent, child: TreeNode, parent: TreeNode) {
    event.stopPropagation();
    this.dragState.draggedChildId.set(child.id);
    this.dragState.draggedParentId.set(parent.id);
    event.dataTransfer?.setData('application/x-advanced-tree-child', JSON.stringify({ childId: child.id, parentId: parent.id }));
    event.dataTransfer!.effectAllowed = 'move';
  }

  onChildDragOver(event: DragEvent, child: TreeNode, parent: TreeNode, direction: 'over' | 'leave') {
    event.preventDefault();
    event.stopPropagation();

    if (direction === 'leave') {
      this.dropIndicatorPosition.set(null);
      return;
    }

    const data = event.dataTransfer?.getData('application/x-advanced-tree-child');
    if (data) {
      const { parentId: draggedParentId, childId: draggedChildId } = JSON.parse(data) as { parentId: string | number; childId: string | number };
      // Restrict dropping into own parent if not allowed
      if (!this.allowDropIntoOwnParent() && draggedParentId === parent.id) {
        this.dropIndicatorPosition.set(null);
        return;
      }
      // Restrict dropping into self or descendant if not allowed
      if (!this.allowDropIntoSelfOrDescendant() && (draggedChildId === parent.id || this.isDescendant(draggedChildId, parent))) {
        this.dropIndicatorPosition.set(null);
        return;
      }
    }

    const target = event.target as HTMLElement;
    const bounding = target.getBoundingClientRect();
    const offset = event.clientY - bounding.top;
    const position: 'above' | 'below' = offset < bounding.height / 2 ? 'above' : 'below';

    this.dropIndicatorPosition.set({
      parentId: parent.id,
      childId: child.id,
      position
    });
  }

  onChildDrop(event: DragEvent, targetChild: TreeNode, parent: TreeNode) {
    event.preventDefault();
    event.stopPropagation();

    const indicator = this.dropIndicatorPosition();
    this.dropIndicatorPosition.set(null);

    const data = event.dataTransfer?.getData('application/x-advanced-tree-child');
    if (data) {
      const { childId, parentId } = JSON.parse(data) as { childId: string | number, parentId: string | number };
      // Restrict dropping into own parent if not allowed
      if (!this.allowDropIntoOwnParent() && parentId === parent.id) {
        this.dropNotAllowed.emit({ reason: 'own-parent', draggedNode: this.findNodeById(childId, this.nodes()), targetNode: parent });
        return;
      }
      // Restrict dropping into self or descendant if not allowed
      if (!this.allowDropIntoSelfOrDescendant() && (childId === parent.id || this.isDescendant(childId, parent))) {
        this.dropNotAllowed.emit({ reason: 'descendant', draggedNode: this.findNodeById(childId, this.nodes()), targetNode: parent });
        return;
      }
      if (parent.children && childId !== targetChild.id) {
        this.reorderChildren(parent, childId, targetChild.id, indicator?.position);
      }
    }
    this.dragState.clear();
  }

  reorderChildren(parent: TreeNode, fromId: string | number, toId: string | number, position: 'above' | 'below' = 'above') {
    const children = parent.children ?? [];
    const fromIdx = children.findIndex(c => c.id === fromId);
    const toIdx = children.findIndex(c => c.id === toId);
    if (fromIdx > -1 && toIdx > -1) {
      const reordered = [...children];
      const [moved] = reordered.splice(fromIdx, 1);
      let insertIdx = position === 'below' ? toIdx + 1 : toIdx;
      if (fromIdx < insertIdx) insertIdx--;
      reordered.splice(insertIdx, 0, moved);
      parent.children = reordered;
      this.childrenReorder.emit({ parent, from: fromIdx, to: insertIdx });
    }
  }

  // --- Guards and helpers ---

  /**
   * Returns true if nodeB is a descendant of nodeA (by id)
   */
  protected isDescendantOrSelf(nodeA: TreeNode, nodeB: TreeNode): boolean {
    if (nodeA.id === nodeB.id) return true;
    return this.isDescendant(nodeA.id, nodeB);
  }

  /**
   * Returns true if the node with id is a descendant of parent
   */
  protected isDescendant(id: string | number | null, parent: TreeNode): boolean {
    if (!parent.children || id == null) return false;
    for (const child of parent.children) {
      if (child.id === id) return true;
      if (this.isDescendant(id, child)) return true;
    }
    return false;
  }

  /**
   * Finds a node by id in the tree
   */
  protected findNodeById(id: string | number, nodes: TreeNode[]): TreeNode | null {
    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children) {
        const found = this.findNodeById(id, node.children);
        if (found) return found;
      }
    }
    return null;
  }

  trackById = (_: number, node: TreeNode) => node.id;
}