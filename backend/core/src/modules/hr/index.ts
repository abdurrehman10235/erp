/**
 * HR Module
 * Employees, leave, attendance, payroll
 */

import { Request, Response } from 'express';
import { getDB } from '../../shared/database';
import { round2 } from '../../shared/money';
import { v4 as uuid } from 'uuid';

export class HRService {
  /**
   * Create employee
   */
  async createEmployee(
    tenantId: string,
    email: string,
    firstName: string,
    lastName: string,
    department: string,
    position: string,
    salary: number,
  ): Promise<any> {
    const db = getDB();
    const id = uuid();

    const employee = {
      id,
      tenantId,
      email,
      firstName,
      lastName,
      department,
      position,
      salary,
      status: 'active',
      hireDate: new Date(),
      createdAt: new Date(),
    };

    await db('employees').insert({
      id,
      tenant_id: tenantId,
      email,
      first_name: firstName,
      last_name: lastName,
      department,
      position,
      salary,
      status: 'active',
      hire_date: new Date(),
      created_at: new Date(),
    });
    return employee;
  }

  /**
   * Record leave request
   */
  async requestLeave(
    tenantId: string,
    employeeId: string,
    startDate: Date,
    endDate: Date,
    reason: string,
  ): Promise<any> {
    const db = getDB();
    const id = uuid();

    // Calculate days
    const days = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    const leave = {
      id,
      tenantId,
      employeeId,
      startDate,
      endDate,
      reason,
      days,
      status: 'pending',
      createdAt: new Date(),
    };

    await db('leave_requests').insert({
      id,
      tenant_id: tenantId,
      employee_id: employeeId,
      start_date: startDate,
      end_date: endDate,
      reason,
      days,
      status: 'pending',
      created_at: new Date(),
    });
    return leave;
  }

  /**
   * Approve leave
   */
  async approveLeave(tenantId: string, leaveId: string, approvedBy: string): Promise<void> {
    const db = getDB();
    await db('leave_requests')
      .where({ tenant_id: tenantId, id: leaveId })
      .update({
        status: 'approved',
        approved_by: approvedBy,
        approved_at: new Date(),
      });
  }

  /**
   * Record attendance
   */
  async recordAttendance(
    tenantId: string,
    employeeId: string,
    date: Date,
    status: 'present' | 'absent' | 'leave',
  ): Promise<any> {
    const db = getDB();

    const attendance = {
      id: uuid(),
      tenantId,
      employeeId,
      date,
      status,
      createdAt: new Date(),
    };

    await db('attendance').insert({
      id: uuid(),
      tenant_id: tenantId,
      employee_id: employeeId,
      date,
      status,
      created_at: new Date(),
    });
    return attendance;
  }

  /**
   * Calculate payroll
   */
  async calculatePayroll(tenantId: string, month: Date): Promise<any[]> {
    const db = getDB();

    // Get all active employees
    const employees = await db('employees')
      .where({ tenant_id: tenantId, status: 'active' })
      .select();

    const payroll = [];

    for (const employee of employees) {
      // Get attendance for month
      const startOfMonth = new Date(month.getFullYear(), month.getMonth(), 1);
      const endOfMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0);

      const attendance = await db('attendance')
        .where({ tenant_id: tenantId, employee_id: employee.id })
        .whereBetween('date', [startOfMonth, endOfMonth])
        .select();

      const daysWorked = attendance.filter((a: any) => a.status === 'present').length;
      const totalDays = Math.ceil((endOfMonth.getTime() - startOfMonth.getTime()) / (1000 * 60 * 60 * 24)) + 1;

      // Simple calculation: (salary / 30) * days_worked
      // pg returns decimal columns as strings, coerce before arithmetic
      const grossSalary = round2((Number(employee.salary) / 30) * daysWorked);
      const tax = round2(grossSalary * 0.15); // 15% tax
      const netSalary = round2(grossSalary - tax);

      payroll.push({
        id: uuid(),
        employeeId: employee.id,
        month,
        grossSalary,
        tax,
        netSalary,
        daysWorked,
        status: 'calculated',
        createdAt: new Date(),
      });
    }

    return payroll;
  }

  /**
   * Process payroll (create journal entries, mark as processed)
   */
  async processPayroll(tenantId: string, payrollIds: string[]): Promise<void> {
    const db = getDB();
    await db('payroll')
      .where({ tenant_id: tenantId })
      .whereIn('id', payrollIds)
      .update({
        status: 'processed',
        processed_at: new Date(),
      });
  }
}

// API Routes
export function createHRRoutes(hrService: HRService) {
  return {
    // POST /hr/employees
    createEmployee: async (req: Request, res: Response) => {
      const { email, firstName, lastName, department, position, salary } = req.body;
      const employee = await hrService.createEmployee(
        req.context!.tenantId,
        email,
        firstName,
        lastName,
        department,
        position,
        salary,
      );
      res.json({ success: true, data: employee });
    },

    // POST /hr/leave
    requestLeave: async (req: Request, res: Response) => {
      const { employeeId, startDate, endDate, reason } = req.body;
      const leave = await hrService.requestLeave(
        req.context!.tenantId,
        employeeId,
        new Date(startDate),
        new Date(endDate),
        reason,
      );
      res.json({ success: true, data: leave });
    },

    // POST /hr/attendance
    recordAttendance: async (req: Request, res: Response) => {
      const { employeeId, date, status } = req.body;
      const attendance = await hrService.recordAttendance(
        req.context!.tenantId,
        employeeId,
        new Date(date),
        status,
      );
      res.json({ success: true, data: attendance });
    },

    // POST /hr/payroll/calculate
    calculatePayroll: async (req: Request, res: Response) => {
      const { month } = req.body;
      const payroll = await hrService.calculatePayroll(req.context!.tenantId, new Date(month));
      res.json({ success: true, data: payroll });
    },
  };
}

export default HRService;
