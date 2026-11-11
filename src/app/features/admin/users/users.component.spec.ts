import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { UsersComponent } from './users.component';
import { UserService } from '../../../core/services/user.service';
import { UserRole } from '../../../core/services/auth.service';
import { UserSummaryDto } from '../../../core/models/user.model';
import { IncidentCategory } from '../../../core/models/incident.model';

const user = (id: string, role: UserRole, specialties: IncidentCategory[] = []): UserSummaryDto => ({
  id, fullName: id, email: `${id}@test.test`, role, isActive: true,
  createdAtUtc: new Date().toISOString(), specialties
});

describe('UsersComponent specialties', () => {
  let fixture: ComponentFixture<UsersComponent>;
  let service: jasmine.SpyObj<UserService>;

  const chips = (row: number) => [...(fixture.nativeElement as HTMLElement)
    .querySelectorAll('tbody tr')[row].querySelectorAll<HTMLButtonElement>('.chip')];

  beforeEach(() => {
    localStorage.setItem('auth_session', JSON.stringify({
      userId: 'admin', fullName: 'Admin', email: 'a@test.test', role: UserRole.Admin,
      accessToken: 'a', expiresAtUtc: new Date(Date.now() + 3_600_000).toISOString()
    }));
    service = jasmine.createSpyObj<UserService>('UserService', ['getAll', 'setSpecialties', 'changeRole', 'setActive']);
    service.getAll.and.returnValue(of({
      success: true, message: '', errors: null,
      data: [user('eric', UserRole.Engineer, [IncidentCategory.Network]), user('rita', UserRole.Reporter)]
    }));
    TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [{ provide: UserService, useValue: service }]
    });
    fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('shows specialty chips for Engineers only', () => {
    expect(chips(0).length).toBe(7);
    expect(chips(0).filter(c => c.classList.contains('on')).map(c => c.textContent!.trim())).toEqual(['Network']);
    expect(chips(1).length).toBe(0);
  });

  it('adds a specialty and saves the full list', () => {
    service.setSpecialties.and.returnValue(of({
      success: true, message: '', errors: null,
      data: user('eric', UserRole.Engineer, [IncidentCategory.Network, IncidentCategory.Security])
    }));

    chips(0).find(c => c.textContent!.trim() === 'Security')!.click();
    fixture.detectChanges();

    expect(service.setSpecialties).toHaveBeenCalledWith('eric', [IncidentCategory.Network, IncidentCategory.Security]);
    expect(chips(0).filter(c => c.classList.contains('on')).length).toBe(2);
  });

  it('removes a specialty', () => {
    service.setSpecialties.and.returnValue(of({ success: true, message: '', errors: null, data: user('eric', UserRole.Engineer) }));

    chips(0).find(c => c.textContent!.trim() === 'Network')!.click();

    expect(service.setSpecialties).toHaveBeenCalledWith('eric', []);
  });
});
