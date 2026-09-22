import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, User, Clock, Lock } from 'lucide-react';
import { RegularClass } from '../types/reservation';

interface CourseTooltipProps {
  course: RegularClass;
  position?: 'above' | 'below';
}

export const CourseTooltip: React.FC<CourseTooltipProps> = ({ course, position = 'above' }) => {
  const isAbove = position === 'above';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98, x: '-50%' }}
      animate={{ opacity: 1, scale: 1, x: '-50%' }}
      exit={{ opacity: 0, scale: 0.98, x: '-50%' }}
      transition={{
        duration: 0.12,
        ease: 'easeOut',
      }}
      className={`absolute left-1/2 z-50 pointer-events-none w-64 p-3.5 rounded-2xl bg-white shadow-[0_16px_48px_rgba(0,0,0,0.22)] border border-slate-200 text-left text-[#1D1D1F] overflow-hidden ${
        isAbove ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1">
          {course.programType && (
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                course.programType === '대학원'
                  ? 'bg-purple-100 text-purple-700 border border-purple-200/60'
                  : 'bg-blue-100 text-[#0071E3] border border-blue-200/60'
              }`}
            >
              {course.programType}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black/[0.04] text-[#6E6E73] border border-black/[0.06]">
            <BookOpen className="w-2.5 h-2.5" /> 정규 수업
          </span>
        </div>
        {course.courseCode && (
          <span className="text-[10px] text-[#86868B] font-mono">
            {course.courseCode}
          </span>
        )}
      </div>

      <div className="text-[13px] font-bold text-[#1D1D1F] leading-tight flex items-start gap-1.5 mb-1.5">
        <BookOpen className="w-4 h-4 text-[#0071E3] shrink-0 mt-0.5" />
        <span>{course.courseName}</span>
      </div>

      <div className="flex flex-col gap-1 text-[11px] text-[#6E6E73] border-t border-black/5 pt-1.5 mt-1.5">
        <div className="flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-[#86868B]" />
          <span>담당: <strong className="text-[#1D1D1F] font-medium">{course.professor || '담당교수 미정'}</strong></span>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#86868B]" />
          <span>시간: {course.day}요일 {course.startTime} ~ {course.endTime}</span>
        </div>
      </div>

      <div className="mt-2 pt-1 border-t border-black/5 text-[10px] text-[#A1A1A6] text-center">
        클릭 시 중복 대관 신청 가능
      </div>

      {/* Tooltip beak/caret */}
      <div
        style={{ left: 'calc(50% - 5px)' }}
        className={`absolute w-2.5 h-2.5 bg-white rotate-45 border-slate-200 ${
          isAbove
            ? 'top-full border-r border-b -mt-1'
            : 'bottom-full border-l border-t -mb-1'
        }`}
      />
    </motion.div>
  );
};
