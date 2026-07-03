<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Attributes\Fillable;

#[Fillable(['subject', 'title', 'body', 'target', 'specific_emails', 'sent_count', 'failed_count', 'status'])]
class EmailBlast extends Model
{
    protected $casts = [
        'specific_emails' => 'array',
    ];
}
