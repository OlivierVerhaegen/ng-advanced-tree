import { Component, TemplateRef, ContentChild, OnInit, ChangeDetectionStrategy, signal, WritableSignal, input, output, inject, SkipSelf, Optional } from '@angular/core';
import { NgTemplateOutlet, CommonModule } from '@angular/common';

import { AdvancedTreeDragStateService } from './services/drag-state';

@Component({
  selector: 'advanced-tree',
  imports: [NgTemplateOutlet, CommonModule],
  templateUrl: './advanced-tree.html',
  styleUrl: './advanced-tree.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'role': 'tree'
  }
})
export class AdvancedTree implements OnInit {
  // SERVICES
  // Used to track drag state across multiple tree instances
  protected readonly dragState = inject(AdvancedTreeDragStateService);

  // INPUTS
  /** Optional id of the parent node (if any) */
  protected readonly parentNode = input<TreeNode | null>(null);
  /** Nodes to display in the tree */
  readonly nodes = input<TreeNode[]>([]);
  /** Whether to allow dragging and dropping nodes within the same tree */
  readonly allowInternalDragDrop = input(true);
  /** Whether to allow dragging nodes from outside the tree into the tree */
  readonly allowExternalDragDrop = input(true);
  /** Whether to allow reordering of child nodes within the same parent node */
  readonly allowChildrenReorder = input(true);
  /**  Whether to allow dropping a node into its own parent (which would have no effect) */
  readonly allowDropIntoOwnParent = input(false);
  /** Whether to allow dropping a node into itself or one of its descendants (which would create a cycle) */
  readonly allowDropIntoSelfOrDescendant = input(false);
  /** Whether to allow nodes with duplicate ids in the tree. If false, a warning will be logged to the console. */
  readonly allowDuplicateIds = input(false);
  /** Space to indent child nodes (horizontally) */
  readonly indentPadding = input<string>('1.25rem');
  /** Height of the area above and below a node that can be used to drop a node when reordering */
  readonly reorderDropAreaY = input<string>('0.25rem');
  /**  CSS class to apply to a node when it is a valid drop target (i.e. when dragging over it). */
  readonly dropHighlightClass = input<string>('drop-highlight');
  /** CSS class to apply to the drop indicator shown above a child node when reordering child nodes. */
  readonly dropIndicatorAboveClass = input<string>('child-drop-highlight-above');
  /** CSS class to apply to the drop indicator shown below a child node when reordering child nodes. */
  readonly dropIndicatorBelowClass = input<string>('child-drop-highlight-below');
  /** If true, when child nodes are reordered,
   * the new order will be applied before the drop event is emited 
   * (so the tree will reflect the new order immediately).
   * If false, the new order will need to be applied by the consumer in response to the childrenReorder event.
   * Default is true. 
   */
  readonly reorderPreRender = input(true);

  // OUTPUTS
  /** Emitted when a node is expanded or collapsed */
  readonly expandChange = output<{ node: TreeNode, expanded: boolean }>();
  /** Emitted when a node is dropped onto another node or into the tree (for external drops). */
  readonly drop = output<DropEvent>();
  /** Emitted when child nodes are reordered within the same parent node. */
  readonly childrenReorder = output<{ parent: TreeNode, from: number, to: number }>();
  /** Emitted when a drop action is not allowed due to configuration (e.g. dropping into own parent or descendant). */
  readonly dropNotAllowed = output<{ reason: string, draggedNode: TreeNode | null, targetNode: TreeNode | null }>();


  // TEMPLATES
  @ContentChild('checkbox', { read: TemplateRef }) checkboxTemplate?: TemplateRef<unknown>;
  @ContentChild('icon', { read: TemplateRef }) iconTemplate?: TemplateRef<unknown>;
  @ContentChild('openIcon', { read: TemplateRef }) openIconTemplate?: TemplateRef<unknown>;
  @ContentChild('closedIcon', { read: TemplateRef }) closedIconTemplate?: TemplateRef<unknown>
  @ContentChild('right', { read: TemplateRef }) rightTemplate?: TemplateRef<unknown>;

  // INTERNAL STATE
  protected readonly highlightedDropTargetId = signal<string | number | null>(null);
  protected readonly dropIndicatorPosition: WritableSignal<DropIndicatorPosition> = signal<DropIndicatorPosition>(null);
  protected readonly openState = signal<Record<string | number, boolean>>({});
  protected readonly checkedState = signal<Record<string | number, CheckedState>>({});
  protected readonly root: AdvancedTree;
  protected readonly parent: AdvancedTree | null;

  // CONSTRUCTOR
  constructor(@Optional() @SkipSelf() parent: AdvancedTree | null) {
    this.root = parent?.root ?? this;
    this.parent = parent;
  }

  // INITIALIZATION
  ngOnInit() {
    const ids = new Set<string | number>();
    const duplicates: (string | number)[] = [];
    const check = (n: TreeNode) => {
      if (ids.has(n.id)) duplicates.push(n.id);
      ids.add(n.id);
      n.children?.forEach(check);
    };

    // Initialize state for all nodes
    this.nodes().forEach(node => {
      if (this.root === this) {
        this.initCheckedState(node);
      }
      this.initOpenState(node);

      if (!this.allowDuplicateIds()) {
        check(node);
      }
    });

    if (!this.allowDuplicateIds()) {
      if (duplicates.length) {
        // eslint-disable-next-line no-console
        console.warn('Duplicate node ids found in tree:', duplicates);
      }
    }
  }

  // CHECKBOX HANDLERS
  private initCheckedState(node: TreeNode) {
    const state = this.root.checkedState();
    if (!(node.id in state)) {
      this.root.checkedState.update(s => ({ ...s, [node.id]: 'unchecked' as CheckedState }));
    }
    node.children?.forEach(child => this.initCheckedState(child));
  }

  protected isChecked(node: TreeNode): CheckedState {
    return this.root.checkedState()[node.id] ?? 'unchecked';
  }

  protected toggleCheckedState(node: TreeNode) {
    const currentState = this.isChecked(node);

    if (currentState === 'checked') {
      // Uncheck all children
      const uncheckChildren = (n: TreeNode) => {
        this.root.checkedState.update(s => ({ ...s, [n.id]: 'unchecked' as CheckedState }));
        n.children?.forEach(uncheckChildren);
      };
      uncheckChildren(node);
    }

    if (currentState === 'unchecked') {
      // Check all children
      const checkChildren = (n: TreeNode) => {
        this.root.checkedState.update(s => ({ ...s, [n.id]: 'checked' as CheckedState }));
        n.children?.forEach(checkChildren);
      };
      checkChildren(node);
    }

    // Update parents
    const updateParents = (parent: AdvancedTree | null = null) => {
      const parentNode = parent?.parentNode() ?? this.parentNode();
      if (!parentNode) return;

      const childStates = (parentNode.children ?? []).map(c => this.isChecked(c));
      const allChecked = childStates.every(c => c === 'checked');
      const someChecked = childStates.some(c => c !== 'unchecked');

      const newState: CheckedState = allChecked ? 'checked' : (someChecked ? 'hasCheckedChild' : 'unchecked');
      this.root.checkedState.update(s => ({ ...s, [parentNode.id]: newState }));
      updateParents(this.parent);
    };
    updateParents();
  }

  // OPEN/CLOSE HANDLERS
  private initOpenState(node: TreeNode) {
    const state = this.openState();
    if (!(node.id in state)) {
      this.openState.update(s => ({ ...s, [node.id]: false }));
    }
    node.children?.forEach(child => this.initOpenState(child));
  }

  protected isOpen(node: TreeNode): boolean {
    return this.openState()[node.id] ?? false;
  }

  protected toggleNode(node: TreeNode) {
    this.openState.update(s => ({ ...s, [node.id]: !this.isOpen(node) }));
    this.expandChange.emit({ node, expanded: this.isOpen(node) });
  }

  // DRAG & DROP HANDLERS
  protected onDragStart(event: DragEvent, node: TreeNode) {
    this.initializeDrag(event, node);
  }

  // Node drag & drop handlers
  protected onDragOver(event: DragEvent, node: TreeNode) {
    event.preventDefault();
    event.stopPropagation();

    // Get drag state
    const draggedChild = this.dragState.draggedChild();
    const draggedRoot = this.dragState.draggedRoot();
    if (!draggedChild || !draggedRoot) {
      this.highlightedDropTargetId.set(null);
      return;
    }

    // Only allow drag over if internal or external drag/drop is allowed
    if ((!this.allowExternalDragDrop() && this.isExternal(draggedRoot, this.root)) ||
        (!this.allowInternalDragDrop() && !this.isExternal(draggedRoot, this.root))) {
      this.highlightedDropTargetId.set(null);
      return;
    }

    // Restrict dropping into own parent if not allowed
    if (!this.allowDropIntoOwnParent() && this.isDirectParent(draggedChild, node, draggedRoot, this.root)) {
      this.highlightedDropTargetId.set(null);
      return;
    }

    // Restrict dropping into self or descendant if not allowed
    if (!this.allowDropIntoSelfOrDescendant() && this.isDescendantOrSelf(draggedChild, node, draggedRoot, this.root)) {
      this.highlightedDropTargetId.set(null);
      return;
    }

    event.dataTransfer!.dropEffect = 'move';
    this.highlightedDropTargetId.set(node.id);
  }

  protected onDragLeave(event: DragEvent, node: TreeNode) {
    event.preventDefault();
    event.stopPropagation();
    if (node) this.highlightedDropTargetId.set(null);
  }

  protected onDrop(event: DragEvent, node: TreeNode) {
    event.preventDefault();
    event.stopPropagation();

    // All checks done in onDragOver, this.highlightedDropTargetId is only set if drop is allowed
    if (this.highlightedDropTargetId() !== node.id) return;

    const draggedNode = this.dragState.draggedChild();
    const fromExternal = this.dragState.draggedRoot() !== this.root;

    // Drop only if we have a draggedChildId
    if (draggedNode === null) return;

    this.drop.emit({
      draggedNode,
      dropTargetNode: node,
      fromExternal
    });

    this.highlightedDropTargetId.set(null);
    this.dragState.clear();
  }

  // Child node drag & drop handlers (for reordering within the same parent)
  protected onChildDragStart(event: DragEvent, child: TreeNode, parent: TreeNode) {
    this.initializeDrag(event, child);
  }

  protected onChildDragOver(event: DragEvent, child: TreeNode, parent: TreeNode, direction: 'over' | 'leave') {
    event.preventDefault();
    event.stopPropagation();

    // Only allow if reordering is allowed
    if (!this.allowChildrenReorder()) {
      this.dropIndicatorPosition.set(null);
      return;
    }

    // Clear if leaving
    if (direction === 'leave') {
      this.dropIndicatorPosition.set(null);
      return;
    }

    // Get drag state
    const draggedChild = this.dragState.draggedChild();
    const draggedRoot = this.dragState.draggedRoot();
    if (!draggedChild || !draggedRoot) {
      this.dropIndicatorPosition.set(null);
      return;
    }

    // Never allow reordering from an external tree
    if (this.isExternal(draggedRoot, this.root)) {
      this.dropIndicatorPosition.set(null);
      return;
    }

    // Restrict dropping into own parent if not allowed
    if (!this.allowDropIntoOwnParent() && this.isDirectParent(draggedChild, child, draggedRoot, this.root)) {
      this.dropIndicatorPosition.set(null);
      return;
    }

    // Restrict dropping into self or descendant if not allowed
    if (!this.allowDropIntoSelfOrDescendant() && this.isDescendantOrSelf(draggedChild, child, this.dragState.draggedRoot()!, this.root)) {
      this.dropIndicatorPosition.set(null);
      return;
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

  protected onChildDrop(event: DragEvent, targetChild: TreeNode, parent: TreeNode) {
    event.preventDefault();
    event.stopPropagation();

    const draggedChild = this.dragState.draggedChild();
    const dropIndicatorPosition = this.dropIndicatorPosition();
    // All checks done in onChildDragOver, this.dropIndicatorPostion is only set if drop is allowed
    if (!dropIndicatorPosition || !draggedChild) return;

    this.reorderChildren(parent, draggedChild.id, targetChild.id, this.dropIndicatorPosition()!.position);
    
    this.dropIndicatorPosition.set(null);
    this.dragState.clear();
  }

  protected reorderChildren(parent: TreeNode, fromId: string | number, toId: string | number, position: 'above' | 'below' = 'above') {
    const children = parent.children ?? [];
    const fromIdx = children.findIndex(c => c.id === fromId);
    const toIdx = children.findIndex(c => c.id === toId);
    if (fromIdx > -1 && toIdx > -1) {
      const reordered = [...children];
      const [moved] = reordered.splice(fromIdx, 1);
      let insertIdx = position === 'below' ? toIdx + 1 : toIdx;
      if (fromIdx < insertIdx) insertIdx--;
      reordered.splice(insertIdx, 0, moved);
      if (this.reorderPreRender()) {
        parent.children = reordered;
      }
      this.childrenReorder.emit({ parent, from: fromIdx, to: insertIdx });
    }
  }

  // GUARDS AND HELPERS
  /**
   * Returns true if nodeB is a descendant of nodeA (by id) or is nodeA itself
   * When sourceRoot and targetRoot are provided, they must be the same for a relationship to be possible.
   */
  protected isDescendantOrSelf(source: TreeNode, target: TreeNode, sourceRoot: AdvancedTree = this.root, targetRoot: AdvancedTree = this.root): boolean {
    if (source.id === target.id && !this.isExternal(sourceRoot, targetRoot)) return true;
    return this.isDescendant(source, target, sourceRoot, targetRoot);
  }

  /**
   * Returns true if the node with id is a descendant of parent.
   * When sourceRoot and targetRoot are provided, they must be the same for a descendant relationship to be possible.
   */
  protected isDescendant(source: TreeNode, target: TreeNode, sourceRoot: AdvancedTree = this.root, targetRoot: AdvancedTree = this.root): boolean {
    if (!target.children || this.isExternal(sourceRoot, targetRoot)) return false;
    for (const targetChild of target.children) {
      if (targetChild.id === source.id) return true;
      if (this.isDescendant(source, targetChild, sourceRoot, targetRoot)) return true;
    }
    return false;
  }

  /**
   * Returns true if source is a direct parent of target (i.e. target is one of source's children).
   * When sourceRoot and targetRoot are provided, they must be the same for a relationship to be possible.
   */
  protected isDirectParent(source: TreeNode, target: TreeNode, sourceRoot: AdvancedTree = this.root, targetRoot: AdvancedTree = this.root): boolean {
    if (!source.children || this.isExternal(sourceRoot, targetRoot)) return false;
    return !!source.children?.some(c => c.id === target.id);
  }

  /**
   * Returns true if sourceRoot and targetRoot are different (i.e. drag/drop is between different trees).
   */
  protected isExternal(sourceRoot: AdvancedTree, targetRoot: AdvancedTree = this.root): boolean {
    return sourceRoot !== targetRoot;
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

  protected trackById = (_: number, node: TreeNode) => node.id;

  /**
   * Initializes drag state when dragging starts on a node (root or child).
   */
  private initializeDrag(event: DragEvent, node: TreeNode) {
    event.stopPropagation();
    // Note: setting dataTransfer data is required for drag & drop to work in some browsers (e.g. Firefox)
    // but the data itself is not used in this implementation because we use a shared service to track drag state.
    event.dataTransfer?.setData('application/x-advanced-tree-node', JSON.stringify(node));
    event.dataTransfer!.effectAllowed = 'move';
    // Set draggedChildId and draggedParentId for root or any node
    this.dragState.draggedChild.set(node);
    this.dragState.draggedParent.set(this.parentNode());
    this.dragState.draggedRoot.set(this.root);
  }
}

type DropIndicatorPosition = {
  parentId: string | number;
  childId: string | number;
  position: 'above' | 'below';
} | null;

type CheckedState = 'checked' | 'hasCheckedChild' | 'unchecked';

export interface TreeNode {
  /**
   * Unique identifier for the node (within the tree)
   */
  id: string | number;
  /**
   * Label to display for the node
   */
  label: string;
  /**
   * Child nodes (if any)
   */
  children?: TreeNode[];
  /**
   * Optional metadata associated with the node (not used by the tree component itself).
   * Will be passed through in events such as drop and childrenReorder.
   */
  metadata?: Record<string, unknown>;
  /**
   * Optional tooltip to show when hovering over the node
   */
  tooltip?: string;
}

export interface DropEvent {
  draggedNode: TreeNode;
  dropTargetNode: TreeNode | null;
  fromExternal: boolean;
}