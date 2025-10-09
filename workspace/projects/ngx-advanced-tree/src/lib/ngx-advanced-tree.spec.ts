import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NgxAdvancedTree } from './ngx-advanced-tree';

describe('NgxAdvancedTree', () => {
  let component: NgxAdvancedTree;
  let fixture: ComponentFixture<NgxAdvancedTree>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NgxAdvancedTree]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NgxAdvancedTree);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
