import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  Headers,
  Req,
  Res,
  NotFoundException,
} from "@nestjs/common";
import type { Response } from "express";
import jwt from "jsonwebtoken";
import { TimetableService } from "./timetable.service.js";
import { toIntID } from "../../db/index.js";

@Controller("api/:schoolId/timetables")
export class TimetableController {
  constructor(private readonly timetableService: TimetableService) { }

  private extractCurrentUser(req?: any): any {
    let currentUser: any = req?.user;
    if (!currentUser && req?.headers?.authorization?.startsWith("Bearer ")) {
      try {
        const token = req.headers.authorization.slice(7).trim();
        const jwtSecret = process.env.JWT_SECRET || "sms-jwt-secret";
        const verifyFn = jwt.verify || (jwt as any).default?.verify;
        currentUser = verifyFn(token, jwtSecret);
      } catch (e) {
        // ignore decoding errors
      }
    }
    return currentUser;
  }

  @Get()
  async getTimetables(
    @Param("schoolId") schoolIdStr: string,
    @Query("classId") classIdStr?: string,
    @Query("teacherId") teacherIdStr?: string,
    // @Query("divisionId") divisionIdStr?: string,
    @Query("division") divisionStr?: string,
    @Query("dayOfWeek") dayOfWeekStr?: string,
    // @Query("classMasterId") classMasterIdStr?: string,
    // @Query("divisionMasterId") divisionMasterIdStr?: string,
    @Headers("academicyearid") academicYearHeader?: string,
    @Req() req?: any
  ) {
    const schoolId = schoolIdStr ? toIntID(String(schoolIdStr)) : null;
    const classId = classIdStr ? toIntID(String(classIdStr)) : null;
    const teacherId = teacherIdStr ? toIntID(String(teacherIdStr)) : null;
    // const divisionId = divisionIdStr ? toIntID(String(divisionIdStr)) : null;
    const division = divisionStr ? String(divisionStr) : null;
    const dayOfWeek = dayOfWeekStr || null;
    // const classMasterId = classMasterIdStr ? toIntID(String(classMasterIdStr)) : null;
    // const divisionMasterId = divisionMasterIdStr ? toIntID(String(divisionMasterIdStr)) : null;

    const currentUser = this.extractCurrentUser(req);

    return this.timetableService.getTimetables(
      schoolId,
      classId,
      teacherId,
      // divisionId,
      division,
      dayOfWeek,
      // classMasterId,
      // divisionMasterId,
      academicYearHeader,
      currentUser
    );
  }

  @Get("download")
  async downloadTimetable(
    @Param("schoolId") schoolIdStr: string,
    @Res() res: Response,
    @Query("format") format?: string,
    @Query("layout") layout?: string,
    @Query("classId") classIdStr?: string,
    @Query("division") divisionStr?: string,
    @Query("teacherId") teacherIdStr?: string,
    @Query("subjectId") subjectIdStr?: string,
    @Query("days") daysStr?: string,
    @Query("dayOfWeek") dayOfWeekStr?: string,
    @Query("search") search?: string,
    @Query("includeBreak") includeBreakStr?: string,
    @Query("breakTitle") breakTitle?: string,
    @Query("breakStartTime") breakStartTime?: string,
    @Query("breakEndTime") breakEndTime?: string,
    @Headers("academicyearid") academicYearHeader?: string,
    @Req() req?: any
  ) {
    const schoolId = schoolIdStr ? toIntID(String(schoolIdStr)) : null;
    const classId = classIdStr ? toIntID(String(classIdStr)) : null;
    const teacherId = teacherIdStr ? toIntID(String(teacherIdStr)) : null;
    const subjectId = subjectIdStr ? toIntID(String(subjectIdStr)) : null;
    const division = divisionStr ? String(divisionStr).trim() : null;

    const rawDays = daysStr || dayOfWeekStr || "";
    const days = rawDays
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);

    const currentUser = this.extractCurrentUser(req);

    const { buffer, contentType, filename } = await this.timetableService.generateTimetableDownload(
      schoolId,
      {
        format: format?.toLowerCase() === "csv" ? "csv" : "pdf",
        layout: layout?.toLowerCase() === "list" ? "list" : "weekly",
        classId,
        division,
        teacherId,
        subjectId,
        days,
        search: search ? String(search).trim() : null,
        includeBreak: includeBreakStr !== "false",
        breakTitle: breakTitle || "Lunch & Recess Break",
        breakStartTime: breakStartTime || "11:30",
        breakEndTime: breakEndTime || "12:00",
      },
      academicYearHeader,
      currentUser
    );

    res.set({
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": buffer.length.toString(),
    });
    res.end(buffer);
  }

  @Post("generate")
  async generateTimetable(
    @Param("schoolId") schoolIdStr: string,
    @Body() body: any,
    @Headers("academicyearid") academicYearHeader?: string
  ) {
    const schoolId = toIntID(String(schoolIdStr));
    const {
      classId,
      daysOfWeek,
      startTime,
      endTime,
      periodDuration,
      breakStartTime,
      breakEndTime,
      clearExisting,
    } = body;

    return this.timetableService.generateTimetable(
      schoolId,
      {
        classId: classId ? toIntID(classId) : null,
        daysOfWeek,
        startTime,
        endTime,
        periodDuration: periodDuration ? Number(periodDuration) : undefined,
        breakStartTime,
        breakEndTime,
        clearExisting: clearExisting !== undefined ? Boolean(clearExisting) : true,
      },
      academicYearHeader
    );
  }

  @Post()
  async createTimetable(
    @Param("schoolId") schoolIdStr: string,
    @Body() body: any,
    @Headers("academicyearid") academicYearHeader?: string
  ) {
    const schoolId = toIntID(String(schoolIdStr));
    const { classId, classMasterId, divisionMasterId, subjectId, teacherId, dayOfWeek, startTime, endTime, classroom } = body;

    return this.timetableService.createTimetable(
      schoolId,
      {
        classId: classId ? toIntID(classId) : null,
        classMasterId: classMasterId ? toIntID(classMasterId) : null,
        divisionMasterId: divisionMasterId ? toIntID(divisionMasterId) : null,
        subjectId: toIntID(subjectId),
        teacherId: teacherId ? toIntID(teacherId) : null,
        dayOfWeek,
        startTime,
        endTime,
        classroom,
      },
      academicYearHeader
    );
  }

  @Put(":id")
  async updateTimetable(
    @Param("id") idStr: string,
    @Body() body: any,
    @Headers("academicyearid") academicYearHeader?: string
  ) {
    const timetableId = toIntID(idStr);
    const { classId, classMasterId, divisionMasterId, subjectId, teacherId, dayOfWeek, startTime, endTime, classroom } = body;

    const updated = await this.timetableService.updateTimetable(
      timetableId,
      {
        classId: classId ? toIntID(classId) : null,
        classMasterId: classMasterId ? toIntID(classMasterId) : null,
        divisionMasterId: divisionMasterId ? toIntID(divisionMasterId) : null,
        subjectId: toIntID(subjectId),
        teacherId: teacherId ? toIntID(teacherId) : null,
        dayOfWeek,
        startTime,
        endTime,
        classroom,
      },
      academicYearHeader
    );

    if (!updated) {
      throw new NotFoundException("Timetable slot not found");
    }
    return updated;
  }

  @Delete(":id")
  async deleteTimetable(@Param("id") idStr: string) {
    const timetableId = toIntID(idStr);
    const deleted = await this.timetableService.deleteTimetable(timetableId);
    if (!deleted) {
      throw new NotFoundException("Timetable slot not found");
    }
    return deleted;
  }
}
