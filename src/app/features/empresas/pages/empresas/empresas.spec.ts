import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ConfirmationService, MessageService } from 'primeng/api';
import { EmpresasComponent } from './empresas';

describe('EmpresasComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmpresasComponent],
      providers: [provideHttpClient(), MessageService, ConfirmationService]
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(EmpresasComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
