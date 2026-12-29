import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { IncidentCreateComponent } from './incident-create.component';

describe('IncidentCreateComponent', () => {
  let fixture: ComponentFixture<IncidentCreateComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [IncidentCreateComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    fixture = TestBed.createComponent(IncidentCreateComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  function submit(values: Record<string, string>) {
    fixture.componentInstance.incidentForm.patchValue({ title: ' VPN down ', description: 'No access since 9 am', ...values });
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.submit-btn')!.click();
    return http.expectOne(r => r.method === 'POST' && r.url.endsWith('/api/incidents')).request.body;
  }

  it('lets the AI choose the category and priority by default', () => {
    const text = (id: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(id)!.selectedOptions[0].textContent;
    expect(text('#category')).toContain('Let the AI decide');
    expect(text('#priority')).toContain('Let the AI decide');

    expect(submit({})).toEqual({ title: 'VPN down', description: 'No access since 9 am', category: null, priority: null });
  });

  it('sends what the person chose', () => {
    expect(submit({ category: '2', priority: '4' })).toEqual(jasmine.objectContaining({ category: 2, priority: 4 }));
  });
});
